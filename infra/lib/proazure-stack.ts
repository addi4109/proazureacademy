import * as cdk from 'aws-cdk-lib'
import { Construct } from 'constructs'
import * as s3 from 'aws-cdk-lib/aws-s3'
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront'
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins'
import * as lambda from 'aws-cdk-lib/aws-lambda'
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2'
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations'
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb'
import * as iam from 'aws-cdk-lib/aws-iam'
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager'
import * as events from 'aws-cdk-lib/aws-events'
import * as targets from 'aws-cdk-lib/aws-events-targets'
import * as logs from 'aws-cdk-lib/aws-logs'
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch'
import * as sqs from 'aws-cdk-lib/aws-sqs'

export class ProAzureStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props)

    const stage = this.node.tryGetContext('stage') || 'prod'
    const prefix = `proazure-${stage}`

    // ---------- S3 buckets ----------
    const frontendBucket = new s3.Bucket(this, 'FrontendBucket', {
      bucketName: `${prefix}-frontend`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      versioned: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    })

    const filesBucket = new s3.Bucket(this, 'FilesBucket', {
      bucketName: `${prefix}-files`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      versioned: true,
      cors: [
        {
          allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.POST],
          allowedOrigins: ['*'],
          allowedHeaders: ['*'],
          maxAge: 3000,
        },
      ],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    })

    // ---------- Secrets ----------
    const backendSecret = new secretsmanager.Secret(this, 'BackendSecret', {
      secretName: `${prefix}/backend`,
      description: 'ProAzure backend secrets (Firebase, SMTP, etc.)',
    })

    // ---------- DynamoDB tables ----------
    const tableDefs: Array<{
      name: string
      pk: string
      sk: string
      gsis?: Array<{ name: string; pk: string; sk?: string }>
      ttl?: string
    }> = [
      { name: 'users', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK', sk: 'GSI1SK' }, { name: 'GSI2', pk: 'GSI2PK', sk: 'GSI2SK' }] },
      { name: 'adminAccounts', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'adminSessions', pk: 'PK', sk: 'SK', ttl: 'expiresAt' },
      { name: 'adminMfaChallenges', pk: 'PK', sk: 'SK', ttl: 'expiresAt' },
      { name: 'adminSetupTokens', pk: 'PK', sk: 'SK', ttl: 'expiresAt' },
      { name: 'courses', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'courseAssignments', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'enrollments', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'learningEnrollments', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'certificates', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }, { name: 'GSI2', pk: 'GSI2PK' }] },
      { name: 'documents', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'supportTickets', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'supportTicketCounters', pk: 'PK', sk: 'SK' },
      { name: 'notifications', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'userNotifications', pk: 'PK', sk: 'SK' },
      { name: 'institutes', pk: 'PK', sk: 'SK' },
      { name: 'instituteProfiles', pk: 'PK', sk: 'SK' },
      { name: 'registrationApprovals', pk: 'PK', sk: 'SK', gsis: [{ name: 'GSI1', pk: 'GSI1PK' }] },
      { name: 'onlineSessions', pk: 'PK', sk: 'SK' },
      { name: 'programmingQuestions', pk: 'PK', sk: 'SK' },
      { name: 'news', pk: 'PK', sk: 'SK' },
      { name: 'initiatives', pk: 'PK', sk: 'SK' },
      { name: 'placements', pk: 'PK', sk: 'SK' },
      { name: 'partners', pk: 'PK', sk: 'SK' },
      { name: 'universities', pk: 'PK', sk: 'SK' },
      { name: 'awards', pk: 'PK', sk: 'SK' },
      { name: 'awardsCertificates', pk: 'PK', sk: 'SK' },
      { name: 'executiveTeam', pk: 'PK', sk: 'SK' },
      { name: 'rateLimitBuckets', pk: 'PK', sk: 'SK', ttl: 'expiresAt' },
      { name: 'dataLifecycleJobs', pk: 'PK', sk: 'SK' },
      { name: 'dataLifecycleEvents', pk: 'PK', sk: 'SK' },
      { name: 'fileAuditLogs', pk: 'PK', sk: 'SK' },
      { name: 'securityAuditEvents', pk: 'PK', sk: 'SK' },
      { name: 'passwordResetTokens', pk: 'PK', sk: 'SK', ttl: 'expiresAt' },
      { name: 'passwordResetOtps', pk: 'PK', sk: 'SK', ttl: 'expiresAt' },
      { name: 'loginOtps', pk: 'PK', sk: 'SK', ttl: 'expiresAt' },
      { name: 'corporatePartners', pk: 'PK', sk: 'SK' },
      { name: 'nodalUniversities', pk: 'PK', sk: 'SK' },
      { name: 'userProfiles', pk: 'PK', sk: 'SK' },
    ]

    const tables: Record<string, dynamodb.Table> = {}
    for (const def of tableDefs) {
      const table = new dynamodb.Table(this, `Table${def.name}`, {
        tableName: `${prefix}-${def.name}`,
        partitionKey: { name: def.pk, type: dynamodb.AttributeType.STRING },
        sortKey: { name: def.sk, type: dynamodb.AttributeType.STRING },
        billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
        encryption: dynamodb.TableEncryption.AWS_MANAGED,
        timeToLiveAttribute: def.ttl,
        removalPolicy: cdk.RemovalPolicy.RETAIN,
        pointInTimeRecovery: true,
      })
      for (const g of def.gsis || []) {
        table.addGlobalSecondaryIndex({
          indexName: g.name,
          partitionKey: { name: g.pk, type: dynamodb.AttributeType.STRING },
          sortKey: g.sk ? { name: g.sk, type: dynamodb.AttributeType.STRING } : undefined,
          projectionType: dynamodb.ProjectionType.ALL,
        })
      }
      tables[def.name] = table
    }

    // ---------- Lambda ----------
    const backendFn = new lambda.Function(this, 'BackendFunction', {
      functionName: `${prefix}-backend`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'lambda.handler',
      code: lambda.Code.fromAsset('../backend'),
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
      environment: {
        NODE_ENV: 'production',
        STORAGE_PROVIDER: 's3',
        S3_BUCKET: filesBucket.bucketName,
        USE_SECRETS_MANAGER: 'true',
        SECRETS_MANAGER_SECRET_ID: backendSecret.secretName,
        DYNAMODB_TABLE_PREFIX: `${prefix}-`,
      },
      logRetention: logs.RetentionDays.ONE_MONTH,
    })
    backendFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['dynamodb:*'],
      resources: [...Object.values(tables).map((t) => t.tableArn), ...Object.values(tables).map((t) => t.tableArn + '/index/*')],
    }))
    backendFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject', 's3:HeadObject'],
      resources: [filesBucket.arnForObjects('*')],
    }))
    backendFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['secretsmanager:GetSecretValue'],
      resources: [backendSecret.secretArn],
    }))
    filesBucket.grantReadWrite(backendFn)

    // ---------- API Gateway HTTP API ----------
    const httpApi = new apigw.HttpApi(this, 'HttpApi', {
      apiName: `${prefix}-api`,
      corsPreflight: {
        allowOrigins: ['*'],
        allowMethods: [apigw.CorsHttpMethod.ANY],
        allowHeaders: ['*'],
      },
    })
    const integration = new integrations.HttpLambdaIntegration('BackendIntegration', backendFn)
    httpApi.addRoutes({ path: '/{proxy+}', methods: [apigw.HttpMethod.ANY], integration })
    httpApi.addRoutes({ path: '/', methods: [apigw.HttpMethod.ANY], integration })

    // ---------- Worker Lambdas ----------
    const dlq = new sqs.Queue(this, 'WorkerDlq', { queueName: `${prefix}-worker-dlq` })
    const dataLifecycleFn = new lambda.Function(this, 'DataLifecycleFn', {
      functionName: `${prefix}-data-lifecycle`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'workers/dataLifecycleWorkerLambda.handler',
      code: lambda.Code.fromAsset('../backend'),
      timeout: cdk.Duration.minutes(5),
      memorySize: 256,
      environment: { NODE_ENV: 'production', USE_SECRETS_MANAGER: 'true', SECRETS_MANAGER_SECRET_ID: backendSecret.secretName, DYNAMODB_TABLE_PREFIX: `${prefix}-`, STORAGE_PROVIDER: 's3', S3_BUCKET: filesBucket.bucketName },
    })
    const graduationFn = new lambda.Function(this, 'GraduationFn', {
      functionName: `${prefix}-graduation`,
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'workers/studentGraduationWorkerLambda.handler',
      code: lambda.Code.fromAsset('../backend'),
      timeout: cdk.Duration.minutes(5),
      memorySize: 256,
      environment: { NODE_ENV: 'production', USE_SECRETS_MANAGER: 'true', SECRETS_MANAGER_SECRET_ID: backendSecret.secretName, DYNAMODB_TABLE_PREFIX: `${prefix}-` },
    })

    // EventBridge schedules
    new events.Rule(this, 'DataLifecycleSchedule', {
      schedule: events.Schedule.rate(cdk.Duration.minutes(1)),
      targets: [new targets.LambdaFunction(dataLifecycleFn, { deadLetterQueue: dlq, retryAttempts: 2 })],
    })
    new events.Rule(this, 'GraduationSchedule', {
      schedule: events.Schedule.rate(cdk.Duration.days(1)),
      targets: [new targets.LambdaFunction(graduationFn, { deadLetterQueue: dlq, retryAttempts: 2 })],
    })

    // ---------- CloudFront ----------
    const oac = new cloudfront.S3OriginAccessControl(this, 'OAC')
    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(frontendBucket, { originAccessControl: oac }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        { httpStatus: 403, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: cdk.Duration.seconds(0) },
        { httpStatus: 404, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: cdk.Duration.seconds(0) },
      ],
    })

    // ---------- CloudWatch alarms ----------
    new cloudwatch.Alarm(this, 'LambdaErrors', {
      metric: backendFn.metricErrors(),
      threshold: 5,
      evaluationPeriods: 1,
    })
    new cloudwatch.Alarm(this, 'Api5xx', {
      metric: httpApi.metricServerError(),
      threshold: 5,
      evaluationPeriods: 1,
    })

    // ---------- Outputs ----------
    new cdk.CfnOutput(this, 'FrontendBucketName', { value: frontendBucket.bucketName })
    new cdk.CfnOutput(this, 'FilesBucketName', { value: filesBucket.bucketName })
    new cdk.CfnOutput(this, 'ApiUrl', { value: httpApi.apiEndpoint })
    new cdk.CfnOutput(this, 'CloudFrontDomain', { value: distribution.distributionDomainName })
    new cdk.CfnOutput(this, 'SecretName', { value: backendSecret.secretName })
  }
}
