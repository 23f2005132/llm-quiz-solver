const axios = require('axios');
const pdf = require('pdf-parse');
const xlsx = require('xlsx');
const llmClient = require('../llmClient');

/**
 * Solve data processing and analysis tasks
 */
async function solve(taskInfo, baseUrl = null) {
    console.log('Data solver activated');

    let combinedData = [];

    // Collect all data sources
    let sources = [];
    if (taskInfo.dataSources) {
        if (Array.isArray(taskInfo.dataSources)) {
            sources = taskInfo.dataSources.flat();
        } else if (typeof taskInfo.dataSources === 'string') {
            sources = taskInfo.dataSources.split(',').map(s => s.trim());
        }
    } else if (taskInfo.dataSource) {
        if (Array.isArray(taskInfo.dataSource)) {
            sources = taskInfo.dataSource.flat();
        } else {
            sources = [taskInfo.dataSource];
        }
    }

    // Download all data
    if (sources.length > 0) {
        for (const url of sources) {
            if (typeof url !== 'string') continue; // Skip invalid URLs
            try {
                // Resolve relative URLs against base URL
                const resolvedUrl = resolveUrl(url, baseUrl);
                const data = await downloadData(resolvedUrl);

                // Add to combined data
                if (data.mimeType) {
                    // Binary data (audio/image)
                    combinedData.push(data);
                } else {
                    // Text/JSON data
                    combinedData.push({
                        mimeType: 'text/plain',
                        data: typeof data === 'string' ? data : JSON.stringify(data)
                    });
                }
            } catch (e) {
                console.warn(`Failed to download data from ${url}:`, e.message);
            }
        }
    } else {
        // Data might be embedded in instructions
        combinedData.push({
            mimeType: 'text/plain',
            data: taskInfo.operation
        });
    }

    // Use LLM to solve with combined data
    return await llmClient.solveDataTask(combinedData, taskInfo.operation, taskInfo.email);
}

/**
 * Resolve relative URLs against a base URL
 */
function resolveUrl(url, baseUrl) {
    if (!url) return null;

    // If URL is already absolute, return as-is
    if (url.startsWith('http://') || url.startsWith('https://')) {
        return url;
    }

    // If no base URL provided, return as-is (will likely fail, but that's expected)
    if (!baseUrl) {
        console.warn(`Relative URL "${url}" found but no base URL provided`);
        return url;
    }

    try {
        // Use Node.js URL API to resolve relative URL
        const resolved = new URL(url, baseUrl);
        console.log(`Resolved relative URL: ${url} -> ${resolved.href}`);
        return resolved.href;
    } catch (error) {
        console.error(`Failed to resolve URL: ${url} against ${baseUrl}`, error.message);
        return url;
    }
}

/**
 * Download and parse data from various sources
 */
async function downloadData(url) {
    console.log('Downloading data from:', url);

    try {
        const response = await axios.get(url, {
            responseType: 'arraybuffer',
            timeout: 30000
        });

        const contentType = response.headers['content-type'];

        // Handle Excel files
        if (url.endsWith('.xlsx') || (contentType && contentType.includes('spreadsheet'))) {
            console.log('Parsing Excel file...');
            const workbook = xlsx.read(response.data, { type: 'buffer' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const jsonData = xlsx.utils.sheet_to_json(worksheet);
            return JSON.stringify(jsonData);
        }

        // Handle PDF files
        if (url.endsWith('.pdf') || (contentType && contentType.includes('pdf'))) {
            console.log('Parsing PDF...');
            const pdfData = await pdf(response.data);
            // Return text content - LLM will have to parse tables from text layout
            return pdfData.text;
        }

        // Handle JSON
        if (contentType && contentType.includes('json')) {
            return JSON.parse(response.data.toString());
        }

        // Handle Audio files
        if (contentType && contentType.startsWith('audio/') || url.match(/\.(mp3|wav|ogg|opus|m4a)$/i)) {
            console.log('Processing audio file...');
            return {
                mimeType: contentType || 'audio/mp3', // Default to mp3 if unknown, but usually axios gets it
                data: response.data.toString('base64')
            };
        }

        // Handle CSV/text
        return response.data.toString();

    } catch (error) {
        console.error('Data download error:', error.message);
        throw error;
    }
}

module.exports = { solve };
