const { DynamoDBClient, BatchWriteItemCommand } = require('@aws-sdk/client-dynamodb');

const dynamo = new DynamoDBClient({});

/**
 * Persists the last vote per user and vote id from a Kinesis batch.
 * @param {{Records: Array<{kinesis: {data: string}}>}} event Kinesis event
 * @returns {Promise<{statusCode: number}>}
 */
exports.handler = async function(event) {
    const dynamoDBItems = event.Records.map(record => {
        // Kinesis data is base64 encoded so decode here
        const vote = JSON.parse(Buffer.from(record.kinesis.data, 'base64').toString('utf8'));
        return {
            PutRequest: {
                Item: {
                    "userid": {
                        S: vote.cognitoid,
                    },
                    "voteid": {
                        S: vote.voteid
                    },
                    "vote_option": {
                        S: vote.option
                    }
                }
            }
        };
    });

    const writeParams = {
        RequestItems: {
            [process.env.VOTE_TABLE_NAME]: dynamoDBItems
        }
    };
    console.log(JSON.stringify(writeParams));

    const result = await dynamo.send(new BatchWriteItemCommand(writeParams));
    console.log(JSON.stringify(result));
    return {statusCode: 200};
};
