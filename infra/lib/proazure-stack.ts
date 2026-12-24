import * as cdk from 'aws-cdk-lib'
import { Construct } from 'constructs'
import * as ec2 from 'aws-cdk-lib/aws-ec2'
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2'
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2'
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations'
import * as iam from 'aws-cdk-lib/aws-iam'
import * as s3 from 'aws-cdk-lib/aws-s3'
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront'
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins'
import * as logs from 'aws-cdk-lib/aws-logs'
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch'

// Stage settings. Override with: cdk deploy -c stage=dev
const stage = (process.env.STAGE || 'prod').toLowerCase()
const prefix = `proazure-${stage}`
const region = 'ap-south-1'

// The single trusted frontend origin for this stage. Never a wildcard.
const allowedOrigins = [
  'https://proazureacademy.amplify.app',
  'https://proazureacademy.amplifyapp.com',
  ...(stage === 'dev' ? ['http://localhost:3000'] : []),
]

// The ALB target (EC2 backend) is only reachable from inside this VPC, so the
// EC2 security group allows traffic from the ALB on the backend port only.
const backendPort = Number(process.env.BACKEND_PORT || 4000)

export class ProAzureStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props)

    // ---------- VPC and internal ALB (private, no public internet entry) ----------
    const vpc = new ec2.Vpc(this, 'Vpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: 'public', subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: 'private', subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 24 },
      ],
    })

    const albSecurityGroup = new ec2.SecurityGroup(this, 'AlbSg', {
      vpc,
      description: 'Internal ALB for the ProAzure API',
      allowAllOutbound: true,
    })

    // EC2 instances launched in the private subnets use the existing AMI and
    // must be attached to the 'backend-instance-sg' security group. That group
    // is updated here to allow traffic only from the ALB.
    const backendSecurityGroupId = process.env.BACKEND_SECURITY_GROUP_ID
    if (backendSecurityGroupId) {
      const backendSg = ec2.SecurityGroup.fromSecurityGroupId(this, 'BackendSg', backendSecurityGroupId, {
        mutable: true,
      })
      backendSg.addIngressRule(albSecurityGroup, ec2.Port.tcp(backendPort), 'Internal ALB to Express backend')
    } else {
      // No existing security group supplied: the stack creates a dedicated one.
      // Replace the EC2 instance's security group with this one at the instance level.
      new cdk.CfnOutput(this, 'BackendSecurityGroupIdHint', {
        value: 'Attach this security group to your EC2 backend instance:',
      })
      new ec2.SecurityGroup(this, 'BackendSg', {
        vpc,
        description: 'ProAzure backend (EC2) - replaced by your existing group if set',
      })
    }

    const alb = new elbv2.ApplicationLoadBalancer(this, 'Alb', {
      vpc,
      internetFacing: false,
      securityGroup: albSecurityGroup,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      dropInvalidHeaderFields: true,
      idleTimeout: cdk.Duration.seconds(120),
    })

    const targetGroup = new elbv2.ApplicationTargetGroup(this, 'BackendTg', {
      vpc,
      port: backendPort,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targets: [],
      healthCheck: {
        path: '/api/v1/health',
        healthyHttpCodes: '200',
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
      deregistrationDelay: cdk.Duration.seconds(30),
    })

    // Attach the running EC2 instance(s) to the target group. Set the instance ID
    // with: cdk deploy -c backendInstanceId=i-0123456789abcdef0
    const backendInstanceId = process.env.BACKEND_INSTANCE_ID
    if (backendInstanceId) {
      const instance = ec2.Instance.fromInstanceAttributes(this, 'BackendInstance', {
        instanceId: backendInstanceId,
        os: ec2.OperatingSystemType.LINUX,
      })
      targetGroup.addTarget(instance)
    } else {
      new cdk.CfnOutput(this, 'BackendInstanceIdRequired', {
        value: 'Set BACKEND_INSTANCE_ID to your EC2 instance ID so it joins the ALB target group.',
      })
    }

    new elbv2.ApplicationListener(this, 'HttpListener', {
      loadBalancer: alb,
      port: 80,
      protocol: elbv2.ApplicationProtocol.HTTP,
      defaultTargetGroups: [targetGroup],
    })

    // ---------- API Gateway HTTP API with VPC Link ----------
    // The HTTP API can only reach the ALB inside the VPC through a VPC Link.
    const vpcLink = new apigwv2.VpcLink(this, 'VpcLink', { vpc, subnetIds: vpc.privateSubnets.map((s) => s.subnetId) })

    const httpApi = new apigwv2.HttpApi(this, 'HttpApi', {
      apiName: `${prefix}-api`,
      // Disable API Gateway's own CORS: the Express app sets CORS headers and
      // answers OPTIONS itself, so we avoid duplicate or wildcard headers.
      corsPreflight: undefined,
      createDefaultStage: true,
      description: 'ProAzure Academy API (EC2 backend behind internal ALB)',
    })

    // Any method on any path is forwarded to the Express app, so every existing
    // route (including /api, /api/v1, /api/images, OPTIONS) keeps working.
    const integration = new integrations.HttpAlbIntegration('AlbIntegration', alb, {
      vpcLink,
      // API Gateway HTTP APIs do not forward cookies; the browser sends cookies
      // to the API and API Gateway forwards them in the request.
      allowNonRequestIdentifiers: false,
    })

    httpApi.addRoutes({
      path: '/{proxy+}',
      anyMethod: true,
      integration,
      // API Gateway default timeouts: 10s request timeout, 10MB max payload.
      // The Express app raises its body limit to 10mb, matching the old setup.
    })
    httpApi.addRoutes({
      path: '/',
      anyMethod: true,
      integration,
    })

    // ---------- CloudWatch: access logs and a 5xx alarm ----------
    const accessLogs = new logs.LogGroup(this, 'ApiAccessLogs', {
      retention: logs.RetentionDays.THREE_MONTHS,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    })

    httpApi.addStage('Prod', {
      stageName: 'prod',
      autoDeploy: true,
      accessLogDestination: new apigwv2.LogGroupLogDestination(accessLogs),
      accessLogFormat: apigwv2.AccessLogFormat.jsonWithStandardFields({
        caller: true,
        httpMethod: true,
        ip: true,
        protocol: true,
        requestTime: true,
        resourcePath: true,
        responseLength: true,
        status: true,
        user: true,
      }),
      throttlingBurstLimit: 2000,
      throttlingRateLimit: 1000,
    })

    new cloudwatch.Alarm(this, 'Api5xxAlarm', {
      metric: httpApi.metricServerError({ period: cdk.Duration.minutes(5) }),
      threshold: 10,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    })

    // ---------- CloudFront: frontend only (SPA + static assets) ----------
    // The frontend is served from Amplify, so a CloudFront distribution is only
    // worth adding if you want a single global CDN with custom caching rules.
    // The API is NOT routed through this distribution. Add an /api cache policy
    // only after you see a real benefit; never cache authenticated responses.
    const frontendBucket = new s3.Bucket(this, 'FrontendBucket', {
      bucketName: `${prefix}-frontend`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      versioned: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    })

    const oac = new cloudfront.S3OriginAccessControl(this, 'FrontendOac')
    const distribution = new cloudfront.Distribution(this, 'FrontendDistribution', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(frontendBucket, { originAccessControl: oac }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        // SPA fallback: Amplify already provides this, so the bucket needs a
        // 404/403 -> index.html rewrite (see deploy notes).
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        { httpStatus: 403, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: cdk.Duration.seconds(0) },
        { httpStatus: 404, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: cdk.Duration.seconds(0) },
      ],
      enableIpV6: true,
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
    })

    // ---------- Outputs ----------
    new cdk.CfnOutput(this, 'ApiUrl', {
      value: httpApi.apiEndpoint,
      description: 'Set VITE_API_BASE_URL to this value in the Amplify build.',
    })
    new cdk.CfnOutput(this, 'AlbDns', { value: alb.loadBalancerDnsName })
    new cdk.CfnOutput(this, 'ApiAccessLogGroup', { value: accessLogs.logGroupName })
    new cdk.CfnOutput(this, 'FrontendBucketName', { value: frontendBucket.bucketName })
  }
}