const axios = require('axios');
const llmClient = require('../llmClient');

/**
 * Solve API data sourcing tasks
 */
async function solve(taskInfo) {
    console.log('API solver activated');

    if (!taskInfo.dataSource) {
        throw new Error('No API endpoint provided');
    }

    try {
        let targetUrl = taskInfo.dataSource;
        if (Array.isArray(targetUrl)) {
            targetUrl = targetUrl[0];
        }
        console.log('Fetching from API:', targetUrl);

        // Make API request
        const response = await axios.get(targetUrl, {
            timeout: 30000,
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'LLM-Quiz-Solver/1.0'
            }
        });

        const data = response.data;
        console.log('API data received:', JSON.stringify(data).substring(0, 200) + '...');

        // Use LLM to process API data
        return await llmClient.solveDataTask(data, taskInfo.operation);

    } catch (error) {
        console.error('API request error:', error.message);
        throw error;
    }
}

module.exports = { solve };
