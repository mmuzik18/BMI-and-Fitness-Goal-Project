import { defineBackend } from '@aws-amplify/backend';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { auth } from './auth/resource.js';
import { data } from './data/resource.js';
import { fitnessApi } from './functions/fitness-api/resource.js';
import { database } from './database.js';

const backend = defineBackend({
  auth,
  data,
  fitnessApi,
});

// Allow the API function to run SQL on the Aurora cluster through the Data API.
const apiFunction = backend.fitnessApi.resources.lambda;
apiFunction.addToRolePolicy(
  new PolicyStatement({
    actions: [
      'rds-data:ExecuteStatement',
      'rds-data:BatchExecuteStatement',
      'rds-data:BeginTransaction',
      'rds-data:CommitTransaction',
      'rds-data:RollbackTransaction',
    ],
    resources: [database.clusterArn],
  })
);
apiFunction.addToRolePolicy(
  new PolicyStatement({
    actions: ['secretsmanager:GetSecretValue'],
    resources: [database.secretArn],
  })
);
