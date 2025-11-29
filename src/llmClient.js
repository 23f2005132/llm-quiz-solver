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
2. Data source URL or file link (if any). Prioritize audio/image/video sources if present over generic CSVs.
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
        const promptText = `Given this data, ${operation}. 
Think step-by-step to ensure accuracy.
Return your response in this JSON format:
{
  "reasoning": "Step-by-step analysis...",
  "answer": "Final answer here"
}`;

        try {
            let parts = [];

            // Handle binary data (audio/image)
            if (data && data.mimeType && data.data) {
                parts.push(promptText);
                parts.push({
                    inlineData: {
                        mimeType: data.mimeType,
                        data: data.data
                    }
                });
            } else {
                // Handle text/JSON data
                const dataStr = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
                parts.push(`${promptText}\n\nData:\n${dataStr}`);
            }

            const result = await this.model.generateContent(parts);
            const response = await result.response;
            return this.parseAnswer(response.text());
        } catch (error) {
            console.error('LLM solveDataTask error:', error);
            throw error;
        }
    }

    /**
     * Extract answer from LLM response
     */
    parseAnswer(response) {
        let text = response.trim();

        // Remove markdown code blocks if present
        text = text.replace(/^```json\s*/, '').replace(/\s*```$/, '');

        try {
            // Try to parse as JSON
            const json = JSON.parse(text);

            // If it has an 'answer' field, return that
            if (json.answer !== undefined) {
                return json.answer;
            }

            return json;
        } catch {
            // If not JSON, try to extract answer if it looks like "Answer: ..."
            // Or just return the text
            return text;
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
