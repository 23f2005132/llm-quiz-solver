const { GoogleGenerativeAI } = require('@google/generative-ai');

class LLMClient {
    constructor() {
        this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    }

    /**
     * Generate response from LLM
     */
    async generate(prompt, context = '') {
        try {
            const fullPrompt = context ? `${context}\n\n${prompt}` : prompt;
            const result = await this.model.generateContent(fullPrompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error('LLM generation error:', error);
            throw error;
        }
    }

    /**
     * Parse quiz instructions and extract key information
     */
    async parseInstructions(instructions) {
        const prompt = `Analyze this quiz task and extract:
1. Task type (scraping, api, data_processing, analysis, visualization)
2. Data source URL or file link (if any)
3. Required operation (e.g., "sum of value column", "count rows", etc.)
4. Expected answer format (boolean, number, string, json, base64)
5. Submit endpoint URL

Quiz instructions:
${instructions}

Respond in JSON format:
{
  "taskType": "...",
  "dataSource": "...",
  "operation": "...",
  "answerFormat": "...",
  "submitUrl": "..."
}`;

        const response = await this.generate(prompt);

        // Extract JSON from response
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }

        throw new Error('Failed to parse instructions');
    }

    /**
     * Solve data analysis task
     */
    async solveDataTask(data, operation) {
        const prompt = `Given this data, ${operation}. 
Provide ONLY the final answer, no explanation.

Data:
${JSON.stringify(data, null, 2)}`;

        const response = await this.generate(prompt);
        return this.parseAnswer(response);
    }

    /**
     * Extract answer from LLM response
     */
    parseAnswer(response) {
        // Try to parse as number
        const num = parseFloat(response.trim());
        if (!isNaN(num)) return num;

        // Try to parse as boolean
        const lower = response.trim().toLowerCase();
        if (lower === 'true') return true;
        if (lower === 'false') return false;

        // Try to parse as JSON
        try {
            return JSON.parse(response.trim());
        } catch {
            // Return as string
            return response.trim();
        }
    }

    /**
     * Generate visualization description
     */
    async describeVisualization(data, chartType) {
        const prompt = `Create a brief description for a ${chartType} chart with this data:
${JSON.stringify(data, null, 2)}

Include title, axis labels, and key insights. Keep it concise.`;

        return await this.generate(prompt);
    }
}

module.exports = new LLMClient();
