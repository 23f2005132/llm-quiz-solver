
const axios = require('axios');
const { GoogleGenerativeAI } = require('@google/generative-ai');

class LLMClient {
    constructor() {
        this.token = process.env.AIPIPE_TOKEN;
        this.apiKey = process.env.GEMINI_API_KEY; // Keep as backup if we switch logic
        this.baseUrl = "https://aipipe.org/geminiv1beta/models";
        this.modelName = "gemini-1.5-flash"; // AIPipe supports this
    }

    async _callApi(payload) {
        if (!this.token) {
            throw new Error('AIPIPE_TOKEN not found in environment variables');
        }

        const url = `${this.baseUrl}/${this.modelName}:generateContent`;

        try {
            const response = await axios.post(url, payload, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json'
                },
                timeout: 30000 // 30s timeout
            });
            return response.data;
        } catch (error) {
            console.error('AIPipe API error:', error.response ? error.response.data : error.message);
            throw error;
        }
    }

    /**
     * Generate response from LLM
     */
    async generate(prompt, context = '') {
        const fullPrompt = context ? `${context}\n\n${prompt}` : prompt;

        const payload = {
            contents: [{
                parts: [{ text: fullPrompt }]
            }]
        };

        try {
            const data = await this._callApi(payload);
            // Extract text from Gemini response structure
            if (data.candidates && data.candidates[0] && data.candidates[0].content) {
                return data.candidates[0].content.parts.map(p => p.text).join('');
            }
            return '';
        } catch (error) {
            console.error('Generation failed:', error.message);
            throw error;
        }
    }

    /**
     * Parse quiz instructions and extract key information
     */
    async parseInstructions(instructions) {
        const prompt = `Analyze this quiz task and extract:
1. Task type (scraping, api, data_processing, analysis, visualization)
2. Data source URL(s) or file link(s) (if any). Return as array if multiple.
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
            try {
                return JSON.parse(jsonMatch[0]);
            } catch (e) {
                console.error("Failed to parse JSON instructions:", e);
            }
        }

        throw new Error('Failed to parse instructions');
    }

    /**
     * Solve data analysis task
     */
    async solveDataTask(data, operation, email = null) {
        const promptText = `Given this data, ${operation}. 
${email ? `User email: ${email} (IMPORTANT: Only use this email for tasks that specifically ask to derive a key or value from the email. Do NOT use it as a data source or cutoff unless explicitly instructed.)` : ''}
Think step-by-step to ensure accuracy.
Return your response in this JSON format:
{
  "reasoning": "Step-by-step analysis...",
  "answer": "Final answer here (ensure content is valid JSON string, escape internal quotes, NO markdown formatting)"
}`;

        try {
            let parts = [];
            parts.push({ text: promptText });

            // Normalize data to array
            const dataItems = Array.isArray(data) ? data : [data];

            for (const item of dataItems) {
                if (item && item.mimeType && item.data) {
                    // Binary data (audio/image) or pre-formatted text data
                    parts.push({
                        inlineData: {
                            mimeType: item.mimeType,
                            data: item.data
                        }
                    });
                } else if (typeof item === 'string') {
                    // Raw string data
                    parts.push({ text: `\nData:\n${item}` });
                } else {
                    // JSON object
                    parts.push({ text: `\nData:\n${JSON.stringify(item, null, 2)}` });
                }
            }

            const payload = {
                contents: [{
                    parts: parts
                }]
            };

            const dataResponse = await this._callApi(payload);

            let textReponse = '';
            if (dataResponse.candidates && dataResponse.candidates[0] && dataResponse.candidates[0].content) {
                textReponse = dataResponse.candidates[0].content.parts.map(p => p.text).join('');
            }

            return this.parseAnswer(textReponse);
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

        // Remove markdown code blocks if present (json or generic)
        text = text.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');

        try {
            // Try to parse as JSON
            const json = JSON.parse(text);

            // If it has an 'answer' field, return that
            if (json.answer !== undefined) {
                // Clean up string answer if it contains markdown code blocks
                if (typeof json.answer === 'string') {
                    return json.answer.replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '').trim();
                }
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
