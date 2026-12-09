import * as cdk from 'aws-cdk-lib';
import {Template} from 'aws-cdk-lib/assertions';
import {HighVolumeVotingSystemStack} from '../lib/HighVolumeVotingSystemStack';

/** Synthesizes the stack once for all assertions. */
function synth(): Template {
  const app = new cdk.App();
  return Template.fromStack(new HighVolumeVotingSystemStack(app, 'TestStack'));
}

const template = synth();

test('creates two enhanced fan-out consumers with event source mappings', () => {
  template.resourceCountIs('AWS::Kinesis::StreamConsumer', 2);
  template.resourceCountIs('AWS::Lambda::EventSourceMapping', 2);
});

test('uses the Node.js 26 runtime for both functions', () => {
  template.allResourcesProperties('AWS::Lambda::Function', {Runtime: 'nodejs26.x'});
});

test('creates the votes and intermediate results tables', () => {
  template.resourceCountIs('AWS::DynamoDB::Table', 2);
});

test('exposes POST /vote backed by Kinesis PutRecord', () => {
  template.hasResourceProperties('AWS::ApiGateway::Method', {
    HttpMethod: 'POST',
    Integration: {Type: 'AWS'},
  });
});

test('does not set stage throttling to zero, which CDK v2 would emit and v1 dropped', () => {
  const stages = template.findResources('AWS::ApiGateway::Stage');
  for (const stage of Object.values(stages)) {
    expect(stage.Properties.MethodSettings).toBeUndefined();
  }
});
