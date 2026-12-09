const { DynamoDBClient, UpdateItemCommand } = require('@aws-sdk/client-dynamodb');

const dynamo = new DynamoDBClient({});

/**
 * Accumulates the votes of a Kinesis batch per vote id and option
 * and adds the counts to the intermediate results table.
 * @param {{Records: Array<{kinesis: {data: string}}>}} event Kinesis event
 * @returns {Promise<{statusCode: number}>}
 */
exports.handler = async function(event) {
    const votes = new Map();

    console.log("Number of Records: [" + event.Records.length + ']');
    event.Records.forEach(record => {
        // Kinesis data is base64 encoded so decode here
        const item = JSON.parse(Buffer.from(record.kinesis.data, 'base64').toString('utf8'));
        const key = item.voteid + item.option;

        const vote = votes.has(key) ? votes.get(key) : {voteid: item.voteid, option: item.option, count: 0};
        vote.count = vote.count + 1;
        votes.set(key, vote);
    });

    console.log(votes);
    await Promise.all([...votes.values()].map(record => dynamo.send(new UpdateItemCommand({
        TableName: process.env.VOTE_TABLE_NAME,
        Key: {
            voteid: { S: record.voteid },
            option: { S: record.option }
        },
        UpdateExpression: 'ADD votes :incr',
        ExpressionAttributeValues: { ':incr': { N: '' + record.count } }
    }))));
    return {statusCode: 200};
};
