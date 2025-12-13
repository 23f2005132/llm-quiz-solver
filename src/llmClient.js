const axios = require('axios');

class LLMClient {
    constructor() {
        this.token = process.env.AIPIPE_TOKEN;
        this.baseUrl = "https://aipipe.org/openrouter/v1/chat/completions";
        this.modelName = "openai/gpt-4.1-nano"; // AIPipe OpenRouter supported model
    }

    async _callApi(messages) {
        if (!this.token) {
            throw new Error('AIPIPE_TOKEN not found in environment variables');
        }

        const payload = {
            model: this.modelName,
            messages: messages
        };

        try {
            const response = await axios.post(this.baseUrl, payload, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json'
                },
                timeout: 60000 // 60s timeout for longer responses
            });

            // Extract text from OpenAI-style response
            if (response.data.choices && response.data.choices[0] && response.data.choices[0].message) {
                return response.data.choices[0].message.content;
            }
            return '';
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

        const messages = [{
            role: "user",
            content: fullPrompt
        }];

        try {
            return await this._callApi(messages);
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

CRITICAL: The "answer" field must contain ONLY the exact value requested - no quotes, no markdown, no HTML, no explanatory text. If the task asks for a path like "/project2/data.md", return exactly that string, nothing more.

Return your response in this JSON format:
{
  "reasoning": "Step-by-step analysis...",
  "answer": "Exact value only - no formatting, no quotes, no wrappers"
}`;

        try {
            // Normalize data to array
            const dataItems = Array.isArray(data) ? data : [data];

            // Build content string (OpenRouter doesn't support multimodal in the same way)
            let contentParts = [promptText];

            for (const item of dataItems) {
                if (item && item.mimeType && item.data) {
                    // For now, skip binary data or note it
                    if (item.mimeType.startsWith('text/')) {
                        contentParts.push(`\nData:\n${item.data}`);
                    } else {
                        contentParts.push(`\n[Binary data of type ${item.mimeType} - skipped]`);
                    }
                } else if (typeof item === 'string') {
                    contentParts.push(`\nData:\n${item}`);
                } else {
                    contentParts.push(`\nData:\n${JSON.stringify(item, null, 2)}`);
                }
            }

            const messages = [{
                role: "user",
                content: contentParts.join('\n')
            }];

            const textResponse = await this._callApi(messages);
            return this.parseAnswer(textResponse);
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
        text = text.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');

        try {
            const json = JSON.parse(text);

            if (json.answer !== undefined) {
                let answer = json.answer;

                // Clean up string answer if it contains formatting
                if (typeof answer === 'string') {
                    // Remove markdown code blocks
                    answer = answer.replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '');

                    // Remove markdown links: [text](url) -> url
                    answer = answer.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$2');

                    // Remove HTML tags
                    answer = answer.replace(/<[^>]+>/g, '');

                    // Remove surrounding quotes if present (but preserve internal quotes)
                    answer = answer.replace(/^["'](.*)["']$/, '$1');

                    return answer.trim();
                }
                return answer;
            }

            return json;
        } catch {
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
