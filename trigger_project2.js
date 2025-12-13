const axios = require('axios');

const LOCAL_URL = 'http://localhost:7860/quiz';
const PROJECT2_URL = 'https://tds-llm-analysis.s-anand.net/project2';

const payload = {
    email: '23f2005132@ds.study.iitm.ac.in',
    secret: 'Qwerty123', // Using the secret from testLive.js
    url: PROJECT2_URL
};

async function triggerProject2() {
    console.log(`Triggering Solver for: ${PROJECT2_URL}`);
    console.log(`Target Server: ${LOCAL_URL}`);

    try {
        const response = await axios.post(LOCAL_URL, payload, {
            headers: { 'Content-Type': 'application/json' }
        });

        console.log('\n✅ Request Sent! Status:', response.status);
        console.log('Response Data:', response.data);
    } catch (error) {
        console.error('\n❌ Error:', error.message);
        if (error.code === 'ECONNREFUSED') {
            console.error('Is the server running? Run "npm start" or "node server.js" in a separate terminal.');
        } else if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', error.response.data);
        }
    }
}

triggerProject2();
