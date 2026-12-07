---
title: Deploy Prisma to AWS Fargate with Terraform
description: Step-by-step infrastructure walkthrough for Prisma on AWS Fargate.
date: "2019-10-22"
category: Infrastructure
---

> **Note:** This walkthrough was written in 2019 for Prisma 1 and Terraform 0.12 and is kept here for reference.

![AWS, Prisma, and Terraform logos](../../assets/prisma-main.png)

A recent project that I worked on introduced Prisma to our stack, an ORM-like layer that does the heavy lifting in your GraphQL server. Rather than diving deep into what Prisma is and how it operates, this post will guide you through using Terraform to automate & deploy the entire stack — The Prisma server & the AWS resources needed to support it.

## What is Prisma?

![Prisma architecture diagram connecting client applications to databases](../../assets/prisma-diagram.png)

Prisma replaces traditional ORMs and simplifies database workflows. It is used to build GraphQL, REST, gRPC APIs and more. It supports PostgreSQL, MySQL and MongoDB. Essentially, it is a standalone infrastructure component that sits on top of your database, and ultimately enables you to talk to your database(s) through a simple and modern API ensuring highly performant and secure database access. We will be using PostgreSQL for this exercise.

### The AWS Stack

- VPC
- ECS (Fargate)
- RDS (PostgreSQL)
- ALB
- CloudWatch (Logs)
- Security Groups

## Getting Started

Here’s a few things you’ll need before we start building our modules:

- Terraform version `0.12`
- ACM public certificate

If you haven’t upgraded Terraform to version 0.12 yet, you should, and take advantage of all the new features.
The final product of this post is **NOT** meant to be production ready. Meaning, there are better ways to handle secrets & not having them in plain text. There might also be additional IAM roles, policies and security groups that you need to create to help lock down your infrastructure. And you should also structure your Terraform projects in such a way that your modules are reusable across all of your environments, which ultimately keep your Terraform code DRY. There’s a section below that touches on this subject. You should also not name your database password `password`, but that goes without saying :)

## Remote State

The first thing you should probably create is your state file. In this tutorial we will be using a remote state file stored on S3, with state locking provided by DynamoDB (`backend.tf`).

```hcl
terraform {
  backend "s3" {
    bucket         = "prisma-tfstate"
    key            = "state.tf"
    region         = "us-west-1"
    dynamodb_table = "prisma-state-lock"
  }
}
```

## Provider

You’ll also need the AWS provider to interact with the many resources supported by AWS (`provider.tf`). Make sure to change your profile as needed.

```hcl
provider "aws" {
  profile = "default"
  region  = "us-west-1"
}
```

## VPC

Next, we create our VPC (`vpc.tf`), which will consist of 2 public subnets, 2 private subnets, an internet gateway, a NAT gateway, & route tables. I’m launching this stack into `us-west-1` so adjust accordingly.

```hcl
# VPC
resource "aws_vpc" "vpc" {
  cidr_block = local.vpc_cidr_block

  tags = {
    Name = "prisma-vpc"
  }
}

# Public Subnets
resource "aws_subnet" "public_subnet" {
  count             = "${length(local.public_subnets)}"
  vpc_id            = aws_vpc.vpc.id
  cidr_block        = "${element(concat(local.public_subnets, list("")), count.index)}"
  availability_zone = "${element(concat(local.availability_zones, list("")), count.index)}"

  tags = {
    Name = "prisma-public-subnet"
  }
}

# Private Subnets
resource "aws_subnet" "private_subnet" {
  count             = "${length(local.private_subnets)}"
  vpc_id            = aws_vpc.vpc.id
  cidr_block        = "${element(concat(local.private_subnets, list("")), count.index)}"
  availability_zone = "${element(concat(local.availability_zones, list("")), count.index)}"

  tags = {
    Name = "prisma-private-subnet"
  }
}

# Routes
resource "aws_route_table" "private" {
  vpc_id = aws_vpc.vpc.id

  tags = {
    Name = "prisma-private-route"
  }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.vpc.id

  tags = {
    Name = "prisma-public-route"
  }
}

# Internet Gateway
resource "aws_internet_gateway" "ig" {
  vpc_id = aws_vpc.vpc.id

  tags = {
    Name = "prisma-ig"
  }
}

resource "aws_route" "ig_public_route" {
  route_table_id         = aws_route_table.public.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.ig.id
}

# NAT Gateway
resource "aws_eip" "nat" {
  vpc = true
}

resource "aws_nat_gateway" "ng" {
  allocation_id = aws_eip.nat.id
  subnet_id     = "${element(aws_subnet.public_subnet.*.id, 0)}"

  tags = {
    Name = "prisma-ng"
  }
}

resource "aws_route" "nat_private_route" {
  route_table_id         = aws_route_table.private.id
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = aws_nat_gateway.ng.id
}

# Route Table Association
resource "aws_route_table_association" "private" {
  count          = "${length(local.private_subnets)}"
  subnet_id      = "${element(aws_subnet.private_subnet.*.id, count.index)}"
  route_table_id = "${element(aws_route_table.private.*.id, count.index)}"
}

resource "aws_route_table_association" "public" {
  count          = "${length(local.public_subnets)}"
  subnet_id      = "${element(aws_subnet.public_subnet.*.id, count.index)}"
  route_table_id = "${element(aws_route_table.public.*.id, count.index)}"
}

locals {
  vpc_cidr_block     = "10.2.0.0/16"
  public_subnets     = ["10.2.1.0/24", "10.2.2.0/24"]
  private_subnets    = ["10.2.10.0/24", "10.2.20.0/24"]
  availability_zones = ["us-west-1b", "us-west-1c"]
}
```

## ECS

Here is the Prisma ECS task definition template in JSON format (`prisma.json`). Note that the `PRISMA_CONFIG` environment variable contains key value pairs of strings which Prisma parses as YAML. For this we can interpolate any values of our choosing using Terraform’s `template_file` data source (see the ECS module below).

```json
[
  {
    "name": "prisma-server",
    "image": "prismagraphql/prisma:1.34.0",
    "essential": true,
    "entryPoint": [],
    "command": [],
    "portMappings": [
      {
        "containerPort": 60000,
        "hostPort": 60000
      }
    ],
    "logConfiguration": {
      "logDriver": "awslogs",
      "secretOptions": [],
      "options": {
        "awslogs-group": "prisma-server",
        "awslogs-region": "us-west-1",
        "awslogs-stream-prefix": "prisma"
      }
    },
    "environment": [
      {
        "name": "JAVA_OPTS",
        "value": "-Xmx1350m"
      },
      {
        "name": "PRISMA_CONFIG",
        "value": "port: 60000\nmanagementApiSecret: ${prisma_secret}\ndatabases:\n  default:\n    connector: ${prisma_connector}\n    host: ${prisma_host}\n    port: ${prisma_db_port}\n    user: ${prisma_user}\n    password: ${prisma_password}\n    migrations: true\n"
      }
    ],
    "ulimits": [
      {
        "name": "nofile",
        "softLimit": 1000000,
        "hardLimit": 1000000
      }
    ]
  }
]
```

Next, we create our ECS cluster (`ecs.tf`). ECS consists of a cluster, a service, a task and a task definition. You can think of a cluster as a logical grouping of containers. A service is essentially the scheduler, and is in charge of making sure that the specified number of tasks is running at all times. The task is the running container instance. The task definition is like a Docker Compose file, and contains the container configurations. You can read more in the [Amazon ECS documentation](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/Welcome.html).

For now we are specifying the desired count as `1`, but you can easily change this to `2` (or more) for higher availability. You’ll also notice a CloudWatch log group is being created here, which Prisma will output logs to.

```hcl
# ECS Cluster
resource "aws_ecs_cluster" "prisma_cluster" {
  name       = "prisma-server-cluster"
  depends_on = [aws_db_instance.rds]
}

# ECS task definition template
data "template_file" "prisma_server_task_template" {
  template = file("prisma.json")

  vars = {
    prisma_user      = var.prisma_user
    prisma_password  = var.prisma_password
    prisma_secret    = var.prisma_secret
    prisma_connector = var.prisma_connector
    prisma_host      = aws_db_instance.rds.address
    prisma_db_port   = var.prisma_db_port
  }
}

# ECS Task Definition
resource "aws_ecs_task_definition" "prisma_server_task" {
  family                   = "prisma-server-task"
  container_definitions    = data.template_file.prisma_server_task_template.rendered
  task_role_arn            = aws_iam_role.ecs_task_execution_role.arn
  execution_role_arn       = aws_iam_role.ecs_task_execution_role.arn
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = 1024
  memory                   = 2048
}

# ECS Service
resource "aws_ecs_service" "prisma_server_service" {
  name    = "prisma-server-service"
  cluster = aws_ecs_cluster.prisma_cluster.id
  depends_on = [
    aws_lb_target_group.prisma_server_target_group,
    aws_lb_listener.prisma_server_listener_https,
    aws_lb_listener.prisma_server_listener_http,
  ]

  task_definition                    = aws_ecs_task_definition.prisma_server_task.arn
  desired_count                      = 1
  deployment_minimum_healthy_percent = 50
  deployment_maximum_percent         = 200
  launch_type                        = "FARGATE"

  network_configuration {
    subnets          = aws_subnet.private_subnet.*.id
    security_groups  = [aws_security_group.prisma_server_alb_sg.id, aws_security_group.rds_access_sg.id]
    assign_public_ip = false
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.prisma_server_target_group.arn
    container_name   = "prisma-server"
    container_port   = 60000
  }
}

# Security Group
resource "aws_security_group" "prisma_server_sg" {
  name        = "prisma-server-ecs-sg"
  description = "allow inbound access from the ALB only"
  vpc_id      = aws_vpc.vpc.id

  ingress {
    protocol        = "-1"
    from_port       = 0
    to_port         = 0
    security_groups = [aws_security_group.prisma_server_alb_sg.id]
    self            = true
  }

  egress {
    protocol    = "-1"
    from_port   = 0
    to_port     = 0
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "prisma-server-sg"
  }
}

# ECS task execution role
resource "aws_iam_role" "ecs_task_execution_role" {
  name               = "prisma-ecs-task-execution-role"
  assume_role_policy = <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Action": "sts:AssumeRole",
      "Principal": {
        "Service": "ecs-tasks.amazonaws.com"
      },
      "Effect": "Allow",
      "Sid": ""
    }
  ]
}
EOF
}

# IAM policy attachment
resource "aws_iam_policy_attachment" "ecs_task_policy_attachment" {
  name       = "prisma-ecs-task-exeuction-policy"
  roles      = [aws_iam_role.ecs_task_execution_role.name]
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

# CloudWatch log group
resource "aws_cloudwatch_log_group" "prisma_server_logs" {
  name = "prisma-server"
}
```

## ALB

Next, we create our ALB (`alb.tf`). The load balancer distributes incoming application traffic across multiple targets, which in this case will be the running ECS tasks.

```hcl
# ALB Instance
resource "aws_lb" "prisma_server_alb" {
  name               = "prisma-server-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.prisma_server_alb_sg.id]
  subnets            = aws_subnet.public_subnet.*.id

  enable_deletion_protection = false

  tags = {
    Name = "prisma-server-alb"
  }
}

# ALB Listener HTTP
resource "aws_lb_listener" "prisma_server_listener_http" {
  load_balancer_arn = aws_lb.prisma_server_alb.arn
  port              = "80"
  protocol          = "HTTP"

  default_action {
    type = "redirect"

    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

# ALB Listener HTTPS
resource "aws_lb_listener" "prisma_server_listener_https" {
  load_balancer_arn = aws_lb.prisma_server_alb.arn
  port              = "443"
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-2016-08"
  certificate_arn   = var.prisma_server_acm

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.prisma_server_target_group.arn
  }
}

# Target Group
resource "aws_lb_target_group" "prisma_server_target_group" {
  name        = "prisma-server-target-group"
  port        = 80
  protocol    = "HTTP"
  vpc_id      = aws_vpc.vpc.id
  target_type = "ip"

  health_check {
    healthy_threshold   = 2
    unhealthy_threshold = 2
    timeout             = 5
    path                = "/status"
    interval            = 10
    matcher             = "200"
  }

  lifecycle {
    create_before_destroy = true
  }
}

# ALB Security Group
resource "aws_security_group" "prisma_server_alb_sg" {
  name        = "prisma-server-alb-sg"
  vpc_id      = aws_vpc.vpc.id
  description = "Security group that allows HTTP & HTTPS traffic to load balancer from anywhere"

  ingress {
    from_port        = 0
    to_port          = 0
    protocol         = "-1"
    cidr_blocks      = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "prisma-server-alb-sg"
  }
}
```

## RDS

Next, we create our RDS instance (`rds.tf`). We are using PostgreSQL as our Prisma database connector.

```hcl
# RDS Instance
resource "aws_db_instance" "rds" {
  identifier             = "prisma-db"
  allocated_storage      = "25"
  storage_type           = "gp2"
  engine                 = "postgres"
  engine_version         = "11.2"
  instance_class         = "db.t2.small"
  name                   = "prisma"
  username               = "prisma"
  password               = "password"
  db_subnet_group_name   = aws_db_subnet_group.rds_subnet_group.name
  vpc_security_group_ids = [aws_security_group.rds_sg.id]
  skip_final_snapshot    = true
  deletion_protection    = false
}

# RDS Subnet Group
resource "aws_db_subnet_group" "rds_subnet_group" {
  name       = "rds-subnet-group"
  subnet_ids = aws_subnet.private_subnet.*.id

  tags = {
    Name = "rds-subnet-group"
  }
}

# RDS Security Group
resource "aws_security_group" "rds_sg" {
  name   = "rds-sg"
  vpc_id = aws_vpc.vpc.id

  ingress {
    from_port       = "5432"
    to_port         = "5432"
    protocol        = "TCP"
    security_groups = [aws_security_group.rds_access_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "rds-sg"
  }
}

# RDS Ingress Security Group
resource "aws_security_group" "rds_access_sg" {
  vpc_id = aws_vpc.vpc.id
  name   = "rds-acess-sg"

  tags = {
    Name = "rds-access-sg"
  }
}
```

## Variables

Next, we can define our variables (`variables.tf`). It’s nice to pretty up your `variables.tf` by adding descriptions and default values if applicable.

```hcl
variable "prisma_user" {}
variable "prisma_password" {}
variable "prisma_secret" {}
variable "prisma_connector" {}
variable "prisma_db_port" {}
variable "prisma_server_acm" {}
```

And lastly, we can create our input variables file. I will be naming it `input.tfvars`. Make sure to update `prisma_server_acm` with the ARN of your ACM certificate. Depending on how the rest of your infrastructure is set up, you can also use a `terraform_remote_state` data source or perhaps an output value to retrieve the ARN of your ACM certificate if it’s handled by Terraform. For now we can just hardcode it.

```hcl
prisma_secret     = "protecting-my-prisma-server"
prisma_user       = "prisma"
prisma_password   = "password"
prisma_connector  = "postgres"
prisma_db_port    = "5432"
prisma_server_acm = "your-acm-arn"
```

## Plan & Apply

Once this is all set up, the magic begins…

Initialize your working directory if you haven’t already with:

```sh
terraform init
```

Next, create your execution plan:

```sh
terraform plan -var-file=input.tfvars
```

This should yield:

```text
Plan: 32 to add, 0 to change, 0 to destroy.
```

Review the plan, and if all looks good, apply the changes:

```sh
terraform apply -var-file=input.tfvars -auto-approve
```

Time to go grab a coffee or a snack. This might take a while. But rest assured when you get back, and by the grace of the Terraform gods, all of your AWS infrastructure and Prisma should have been automagically deployed! Woo!

```text
Apply complete! Resources: 32 added, 0 changed, 0 destroyed.
```

Navigate to your ALB endpoint and you should see your Prisma server up & running!

![Prisma server running and accessible through the ALB endpoint](../../assets/prisma-ui.png)

## Reusable Modules

If you have multiple environments that you plan to deploy to, you can structure your repo in such a way that your Terraform modules are reusable across dev, stage, and prod. You can even put your modules into a separate repo entirely.

Your project structure should end up looking something like this:

```text
stage
  └ tasks
     └ prisma.json
  └ main.tf
  └ input.tfvars
  └ secrets.tfvars
prod
  └ tasks
     └ prisma.json
  └ main.tf
  └ input.tfvars
  └ secrets.tfvars
modules
  └ prisma-cluster
     └ alb.tf
     └ ecs.tf
     └ variables.tf
  └ prisma-rds
     └ rds.tf
     └ variables.tf
```

And your `main.tf` should now look something like this:

```hcl
module "prisma-alb" {
  source = "../modules/prisma-alb"
  ...
}

module "prisma-rds" {
  source = "../modules/prisma-rds"
  ...
}

module "prisma-ecs" {
  source = "../modules/prisma-ecs"
  ...
}

module "prisma-vpc" {
  source = "../modules/prisma-vpc"
  ...
}
```

At this point, the only difference should be your `tfvars` file(s) across all of your environments. This might not be perfect, but it helps keep your code DRY.

## Conclusion

The purpose of this post (and it’s my first one!) is meant to be a learning exercise, hopefully for you, but also for me. I would really appreciate any feedback that can help me as well as others going forward. That being said, my experience with Terraform has been nothing short of amazing and I hope it is for you too!
