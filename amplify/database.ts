/**
 * Connection details for the Aurora Serverless MySQL database.
 *
 * The API talks to the database through the RDS Data API, which uses these
 * ARNs instead of a host/port connection. The secret holds the database
 * password and is managed by RDS. None of these values are sensitive on their
 * own, since access is controlled by IAM.
 */
export const database = {
  region: "us-east-1",
  clusterArn: "arn:aws:rds:us-east-1:636540840616:cluster:fitness-tracker",
  secretArn:
    "arn:aws:secretsmanager:us-east-1:636540840616:secret:rds!cluster-72e5e141-4280-4a78-afaa-752089cc1536-1g7oSD",
  databaseName: "fitness_tracker",
};
