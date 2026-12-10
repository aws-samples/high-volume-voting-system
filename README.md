# High Traffic Voting System
This sample can be used as a baseline implementing Systems that can handle hundreds of thousand and even Millions of Requests/Vots per Second.

> [!WARNING]
> This sample has no authentication. It is built for load tests, not for real votes.
> Read [Security](#security) before you deploy it for an event with real voters.

The Spike will be absorbed and all Votes are written to a DynamoDB database. This can take longer than the vote is available. 
So the System offers also intermediate Results in near Realtime. 

## Architecture Diagram
![Architecture](images/Architecture.png)
1) The User sending their vote via Rest-API to Amazon API Gateway
2) Amazon API Gateway writes all incoming votes directly to an Amazon Kinesis Data stream. This stream is divided into Shards and every Shard 
can ingest 1000 records or 1MiB of Data per second. Because the vote object is small in size the records limit applies. That means you have to 
provision enough Shards for the expected peak Load.
3) A Lambda Function then writes all the incoming votes to a DynamoDB Table. The Lambda Function ensures that only one vote per `cognitoid` and option 
is saved in the Database. This is one vote per user only if `cognitoid` is a verified identity (see [Security](#security)). Only the last submitted option is persisted. Older values will be overwritten with the least vote value. The required 
Write Capacity Units (WCU) can be controlled first by the parallelization factor of the consumer and second by the batch size. With this it is 
possible to balance between fast delivery of the final results and the costs for the required Write Capacity Units.
4) Depending on the configuration in 3) it can take much longer to get the final voting results because every vote has do be processed 
before the final results can be calculated. The second Lambda function has a much higher batch Size and accumulates the votes internally and only
updates the count for every option. 
Multiple votes will not be filtered out. So someone can compromise the results by submitting the vote over and over again. In the intermediate result
every vote is counted and potentially represents not the exact results. For the exact result, where only one vote per user is counted, can be calculated
at the end when every vote is processed by the Lambda function from 3). But with this separation it is possible to have a vote indication as soon 
as the votes flying into the system.
   
## Impact of batch size and batch window to Database load
![Wirte Capacity Units 25 and 10](images/WCU-difference-Batch-size_25_vs_10.png)

The graph shows two scenarios with 20k Messages/second over a 10 Minute Timeframe (green line). The graph uses two scales, on the left side for 
messages/s and WCU/s for saving the votes and on the right side the consumed WCU of the intermediate results.   
With a batch size of 25 the peak WCU usage was around 18k.
With 10 as batch size the system uses only half the WCU's but also took as twice the time.  
The orange line shows the used WCU for the intermediate results table. Because the functions accumulates the results before writing it to the database 
the function need only a fraction of the WCU's and finished the work only a few seconds after the last votes coming in.

![Wirte Capacity Units 25 and 10](images/WCU-difference-maxBatchWindow-2-vs-5_seconds.png)

This graph shows the impact of the batch window for the intermediate results function. The function uses the max allowed batch size of 10k elements.
After watching the logs, with 20k Messages/Second the batch had a size of under 1k messages per Lambda invocation which results in more writes to the 
database. On the left side the batch window was set to 2 seconds and on the right side to 5 seconds. This reduced the required writes by 3 with no 
meaningful impact on the speed handling all votes.

## Security
The `POST /vote` endpoint has no authorizer. Anyone who knows the URL can send votes.

The voter identity is the `cognitoid` field of the request body. Nothing verifies it.
This is on purpose: the load test in `loadtest/` sends a random, client-generated `cognitoid` for every virtual user.

As a result, the one-vote-per-user rule above only holds for honest callers:
- A caller can send votes with new `cognitoid` values. Every value counts as a separate voter in the final result.
- A caller who uses another voter's `cognitoid` replaces that voter's choice.
- The `cognitoid` is also the Kinesis partition key, so a caller chooses which shard each vote goes to.

Before you use this sample with real voters, add authentication:
1. Add an Amazon Cognito user pool authorizer to the `/vote` method.
2. Take the identity from the verified token (`$context.authorizer.claims.sub`) in the request template. Use it as `cognitoid` and as the partition key.
3. Ignore any `cognitoid` value in the request body.

The stage sets no throttling limits of its own. Only the account-level API Gateway quota for the Region limits requests.
For a public event, also set stage or usage plan throttling and consider AWS WAF rate-based rules.

## Deployment with CDK
Prerequisites: Node.js 22 or later and AWS credentials for the target account.

```bash
npm install
npx cdk bootstrap
npx cdk deploy
```

Run the tests with `npm test`.

## Load test
The load test uses [Artillery](https://www.artillery.io/).
Set `config.target` in `loadtest/test.yaml` to the API URL that `cdk deploy` prints. Then run:

```bash
cd loadtest
npx artillery run test.yaml
```

## FAQs
### Q: How can I contribute?

See the [Contributing Guidelines](CONTRIBUTING.md) for details.

## License

This library is licensed under the MIT-0 License. See the [LICENSE](LICENSE) file.