const llmClient = require('./llmClient');

/**
 * Parse quiz task to determine type and extract key information
 */
async function parseTask(instructions) {
    try {
        // Use LLM to parse instructions
        const parsed = await llmClient.parseInstructions(instructions);

        // Validate and clean the parsed data
        if (parsed && typeof parsed === 'object') {
            // Ensure submitUrl is valid
            if (!parsed.submitUrl || parsed.submitUrl === 'not_specified' || parsed.submitUrl === 'null') {
                parsed.submitUrl = extractSubmitUrl(instructions);
            }

            // Ensure dataSource is valid
            if (parsed.dataSource === 'not_specified' || parsed.dataSource === 'null') {
                parsed.dataSource = null;
            }

            return parsed;
        }

        // If LLM parsing returned invalid data, fall through to fallback
        throw new Error('Invalid LLM parse result');

    } catch (error) {
        console.error('Task parsing error:', error.message);
        console.log('Using fallback parsing...');

        // Fallback: simple keyword matching and URL extraction
        const lower = instructions.toLowerCase();

        let taskType = 'analysis';
        if (lower.includes('download') || lower.includes('scrape') || lower.includes('visit')) {
            taskType = 'scraping';
        } else if (lower.includes('api') || lower.includes('endpoint')) {
            taskType = 'api';
        } else if (lower.includes('chart') || lower.includes('visuali') || lower.includes('plot')) {
            taskType = 'visualization';
        } else if (lower.includes('data') || lower.includes('csv') || lower.includes('excel') || lower.includes('pdf')) {
            taskType = 'data_processing';
        }

        // Extract all URLs from instructions (absolute and relative)
        // Also capture relative paths in text (e.g. /project2/gh-tree.json)
        const urlRegex = /(?:href|src)=["']([^"']+)["']|https?:\/\/[^\s<>"]+|(?:\s|^)(\/[\w\-\.\/]+\.(?:json|csv|xml|txt|md|png|jpg|jpeg|gif|opus|mp3|wav))/g;

        const urlMatches = [];
        let match;
        while ((match = urlRegex.exec(instructions)) !== null) {
            // Group 1: href/src value
            // Group 0: http URL (if no group 1)
            // Group 2: relative path in text
            let url = match[1] || match[2] || match[0];

            // Clean up
            url = url.trim();
            if (url.startsWith('href=') || url.startsWith('src=')) {
                url = url.split(/=["']/)[1].replace(/["']$/, '');
            }
            urlMatches.push(url);
        }

        // Find data sources (all non-submit URLs)
        let dataSources = [];
        if (urlMatches && urlMatches.length > 0) {
            dataSources = urlMatches.filter(url => !url.includes('submit'));
        }

        // Extract submit URL
        const submitUrl = extractSubmitUrl(instructions, urlMatches);

        return {
            taskType,
            dataSource: dataSources.length > 0 ? dataSources[0] : null, // Keep for backward compatibility
            dataSources: dataSources, // New array field
            operation: instructions,
            answerFormat: 'number',
            submitUrl: submitUrl || '/submit' // Fallback to relative /submit
        };
    }
}

/**
 * Extract submit URL from instructions
 */
function extractSubmitUrl(instructions, urlMatches = null) {
    // Extract all URLs if not provided
    if (!urlMatches) {
        urlMatches = instructions.match(/https?:\/\/[^\s<>"]+/g);
    }

    if (!urlMatches || urlMatches.length === 0) {
        console.warn('No URLs found in instructions');
        return null;
    }

    // Look for URL with 'submit' in it
    const submitMatch = urlMatches.find(url => url.toLowerCase().includes('submit'));
    if (submitMatch) {
        return cleanUrl(submitMatch);
    }

    // Look for URL in a form action or similar
    const formMatch = instructions.match(/action=["']([^"']+)["']/i);
    if (formMatch && formMatch[1]) {
        return cleanUrl(formMatch[1]);
    }

    // Look for URL after "Post" or "Submit" keywords
    const postMatch = instructions.match(/(?:post|submit).*?(https?:\/\/[^\s<>"]+)/i);
    if (postMatch && postMatch[1]) {
        return cleanUrl(postMatch[1]);
    }

    // Default to '/submit' (relative) if no specific submit URL found
    // This allows quizSolver to resolve it against the current URL
    return '/submit';
}

/**
 * Clean URL by removing trailing punctuation and HTML entities
 */
function cleanUrl(url) {
    if (!url) return null;

    // Remove trailing punctuation, quotes, and HTML tags
    let cleaned = url
        .replace(/[.,;:!?)]+$/, '')
        .replace(/["'<>]+/g, '')
        .trim();

    // Remove explanatory text often added by LLM (e.g., "(relative to...)")
    // Matches " (..." or " [..." at the end
    cleaned = cleaned.replace(/\s+[\(\[].*?[\)\]]$/, '');

    return cleaned;
}

module.exports = { parseTask };
