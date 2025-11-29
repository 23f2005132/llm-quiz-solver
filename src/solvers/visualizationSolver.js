// const { createCanvas } = require('canvas');
// const { Chart } = require('chart.js/auto');
const llmClient = require('../llmClient');

/**
 * Solve visualization tasks
 * Note: Canvas package removed due to build issues on Windows
 * Using LLM to generate visualization descriptions instead
 */
async function solve(taskInfo) {
    console.log('Visualization solver activated');

    try {
        // Since canvas is not available, use LLM to generate a description
        // of what the visualization should look like
        const visualizationPrompt = `Based on this task: ${JSON.stringify(taskInfo)}, 
        describe what visualization or chart would best represent this data. 
        Be specific about chart type, data points, and key insights.`;

        const description = await llmClient.generateContent(visualizationPrompt);

        console.log('Generated visualization description:', description);
        return description;

    } catch (error) {
        console.error('Visualization error:', error);
        // Fallback: return simple description
        return `Visualization for: ${taskInfo.operation || 'data analysis'}`;
    }
}

module.exports = { solve };
