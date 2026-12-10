import {Duration} from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as kinesis from 'aws-cdk-lib/aws-kinesis';
import * as iam from 'aws-cdk-lib/aws-iam';
import {Effect} from 'aws-cdk-lib/aws-iam';
import {Construct} from 'constructs';

export interface EnahncedFanOutEventProps {
    lambdaFunction: lambda.IFunction;
    kinesisStream: kinesis.IStream;
    batchSize?: number|undefined;
    parallelizationFactor?: number|undefined;
    startingPosition?: lambda.StartingPosition|undefined;
    maxBatchingWindow?: Duration|undefined;
}

// Creates an EnhancedFanOut Reseiver and a Lambda Event Mapping for this
export class EnhancedFanOutEvent extends Construct {

    public readonly handler: lambda.Function;

    constructor(scope: Construct, id: string, props: EnahncedFanOutEventProps) {
        super(scope, id);

        const consumer = new kinesis.CfnStreamConsumer(this, id+'Consumer', {
            consumerName: id + 'Consumer',
            streamArn: props.kinesisStream.streamArn,
        });

        new lambda.EventSourceMapping(this, 'votesCounterEventSourceMapping', {
            eventSourceArn: consumer.attrConsumerArn,
            target: props.lambdaFunction,
            startingPosition: props.startingPosition,
            batchSize: props.batchSize,
            maxBatchingWindow: props.maxBatchingWindow,
            parallelizationFactor: props.parallelizationFactor,

        });

        props.lambdaFunction.addToRolePolicy(new iam.PolicyStatement({
            actions: ['kinesis:SubscribeToShard'],
            effect: Effect.ALLOW,
            resources: [
                consumer.attrConsumerArn
            ]
        }));

    }
}