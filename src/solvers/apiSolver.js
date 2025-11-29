const axios = require('axios');
const llmClient = require('../llmClient');

/**
 * Solve API data sourcing tasks
 */
async function solve(taskInfo, baseUrl = null) {
    console.log('API solver activated');

    if (!taskInfo.dataSource) {
        throw new Error('No API endpoint provided');
    }

    try {
        let targetUrl = taskInfo.dataSource;
        if (Array.isArray(targetUrl)) {
            targetUrl = targetUrl[0];
        }

        // Resolve relative URL
        if (baseUrl && targetUrl && !targetUrl.startsWith('http')) {
            try {
                targetUrl = new URL(targetUrl, baseUrl).href;
                console.log(`Resolved relative API URL: ${taskInfo.dataSource} -> ${targetUrl}`);
            } catch (e) {
                console.warn('Failed to resolve relative API URL:', e.message);
            }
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

        // Check if data contains GitHub tree params
        if (data && data.owner && data.repo && data.sha) {
            console.log('Detected GitHub tree params. Fetching tree...');
            try {
                const githubUrl = `https://api.github.com/repos/${data.owner}/${data.repo}/git/trees/${data.sha}?recursive=1`;
                console.log('Fetching GitHub tree from:', githubUrl);

                const treeResponse = await axios.get(githubUrl, {
                    timeout: 30000,
                    headers: {
                        'Accept': 'application/json',
                        'User-Agent': 'LLM-Quiz-Solver/1.0'
                    }
                });

                // Replace data with the fetched tree
                // Only keep the tree array to save tokens, or maybe just file paths?
                // The tree can be huge. Let's map to paths.
                if (treeResponse.data && treeResponse.data.tree) {
                    const filePaths = treeResponse.data.tree.map(item => item.path);
                    console.log(`Fetched ${filePaths.length} files from GitHub tree.`);

                    // Combine original params with file list
                    const combinedData = {
                        params: data,
                        files: filePaths
                    };

                    return await llmClient.solveDataTask(combinedData, taskInfo.operation);
                }
            } catch (ghError) {
                console.warn('Failed to fetch GitHub tree:', ghError.message);
                // Fallback to original data if fetch fails
            }
        }

        // Use LLM to process API data
        return await llmClient.solveDataTask(data, taskInfo.operation);

    } catch (error) {
        console.error('API request error:', error.message);
        throw error;
    }
}

module.exports = { solve };
