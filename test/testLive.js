const axios = require('axios');

const LIVE_URL = 'https://23f2005132-llm-quiz-solver.hf.space/quiz';
const DEMO_URL = 'https://tds-llm-analysis.s-anand.net/demo';

const payload = {
    email: '23f2005132@ds.study.iitm.ac.in',
    secret: 'Qwerty123',
    url: DEMO_URL
};

async function testLive() {
    console.log(`Testing Live Endpoint: ${LIVE_URL}`);
    console.log('Payload:', JSON.stringify(payload, null, 2));

    try {
        const response = await axios.post(LIVE_URL, payload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 10000 // 10s timeout for initial handshake
        });

        console.log('\n✅ Success! Response:', response.status);
        console.log('Data:', response.data);
        console.log('\nThe quiz solver has started on the server. Check your Space logs for progress.');

    } catch (error) {
        console.error('\n❌ Error:', error.message);
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', error.response.data);
        } else {
            console.error('Make sure the Space is "Running" and the URL is correct.');
        }
    }
}

testLive();
