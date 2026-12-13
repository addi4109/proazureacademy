#!/usr/bin/env node
import 'source-map-support/register'
import * as cdk from 'aws-cdk-lib'
import { ProAzureStack } from '../lib/proazure-stack'

const app = new cdk.App()
new ProAzureStack(app, 'ProAzureStack', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'ap-south-1' },
})
