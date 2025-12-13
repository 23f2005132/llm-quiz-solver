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

    async _callGeminiApi(parts) {
        if (!this.token) {
            throw new Error('AIPIPE_TOKEN not found in environment variables');
        }

        const payload = {
            contents: [{
                parts: parts
            }]
        };

        try {
            const response = await axios.post(
                "https://aipipe.org/geminiv1beta/models/gemini-1.5-flash:generateContent",
                payload,
                {
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 60000
                }
            );

            // Extract text from Gemini response
            if (response.data.candidates && response.data.candidates[0] && response.data.candidates[0].content) {
                return response.data.candidates[0].content.parts.map(p => p.text).join('');
            }
            return '';
        } catch (error) {
            console.error('Gemini API error:', error.response ? error.response.data : error.message);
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

CRITICAL INSTRUCTIONS FOR THE "answer" FIELD:
1. If the task explicitly requires a JSON structure (e.g., {chart_type, reason} or [{customer_id, total}]), put that EXACT JSON structure in the "answer" field.
2. If the task asks for a simple value (string, number, boolean, path), put ONLY that exact value - no quotes, no markdown, no HTML.
3. NO markdown formatting, code blocks, or explanatory text around the answer.

Return your response in this JSON format:
{
  "reasoning": "Step-by-step analysis...",
  "answer": <exact value or JSON structure required by the task>
}`;

        try {
            // Normalize data to array
            const dataItems = Array.isArray(data) ? data : [data];

            // Check if we have audio/image data
            const hasMultimodal = dataItems.some(item =>
                item && item.mimeType && item.data &&
                (item.mimeType.startsWith('audio/') || item.mimeType.startsWith('image/'))
            );

            if (hasMultimodal) {
                // Use Gemini for audio/image tasks
                console.log('Detected audio/image data, using Gemini API');
                let parts = [{ text: promptText }];

                for (const item of dataItems) {
                    if (item && item.mimeType && item.data) {
                        parts.push({
                            inlineData: {
                                mimeType: item.mimeType,
                                data: item.data
                            }
                        });
                    } else if (typeof item === 'string') {
                        parts.push({ text: `\nData:\n${item}` });
                    } else if (item) {
                        parts.push({ text: `\nData:\n${JSON.stringify(item, null, 2)}` });
                    }
                }

                const textResponse = await this._callGeminiApi(parts);
                return this.parseAnswer(textResponse);
            } else {
                // Use GPT for text-only tasks
                console.log('Text-only data, using GPT API');
                let contentParts = [promptText];

                for (const item of dataItems) {
                    if (item && item.mimeType && item.data) {
                        if (item.mimeType.startsWith('text/')) {
                            contentParts.push(`\nData:\n${item.data}`);
                        }
                    } else if (typeof item === 'string') {
                        contentParts.push(`\nData:\n${item}`);
                    } else if (item) {
                        contentParts.push(`\nData:\n${JSON.stringify(item, null, 2)}`);
                    }
                }

                const messages = [{
                    role: "user",
                    content: contentParts.join('\n')
                }];

                const textResponse = await this._callApi(messages);
                return this.parseAnswer(textResponse);
            }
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
