const { GoogleGenerativeAI } = require('@google/generative-ai');

const apiKey = 'AIzaSyDQfRwotNV9q4DjuRL3C9h6WB5zUBElT5A';
const genAI = new GoogleGenerativeAI(apiKey);

async function testModels() {
    const models = [
        'gemini-2.0-flash-exp',
        'gemini-2.5-flash',
        'gemini-1.5-flash',
        'gemini-1.5-pro',
        'gemini-pro'
    ];

    for (const modelName of models) {
        try {
            console.log(`\nTesting model: ${modelName}`);
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent('Say hello');
            const response = await result.response;
            console.log(`✓ SUCCESS with ${modelName}`);
            console.log(`Response: ${response.text()}`);
            return modelName; // Return successful model name
        } catch (error) {
            console.log(`✗ FAILED with ${modelName}: ${error.message}`);
        }
    }
    console.log('\n❌ All models failed');
}

testModels();
