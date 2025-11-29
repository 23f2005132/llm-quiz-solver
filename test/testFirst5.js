const axios = require('axios');

const email = '23f2005132@ds.study.iitm.ac.in';
const secret = 'Qwerty123';
const endpoint = 'http://localhost:7860/quiz';

const urls = [
    'https://p2testingone.vercel.app/q1.html',
    'https://p2testingone.vercel.app/q2.html',
    'https://p2testingone.vercel.app/q3.html',
    'https://p2testingone.vercel.app/q4.html',
    'https://p2testingone.vercel.app/q5.html'
];

async function testFirst5() {
    console.log('Testing first 5 p2testingone URLs with improved parser...\n');

    for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        console.log(`[${i + 1}/5] Triggering: ${url}`);

        try {
            const response = await axios.post(endpoint, { email, secret, url });
            console.log(`✓ Accepted: ${response.data.message}`);

            // Wait 6 seconds between requests to avoid rate limits
            if (i < urls.length - 1) {
                console.log('Waiting 6 seconds...\n');
                await new Promise(r => setTimeout(r, 6000));
            }
        } catch (error) {
            console.log(`✗ Failed: ${error.message}\n`);
        }
    }

    console.log('\n=== All 5 requests sent ===');
    console.log('Check server logs for results.');
}

testFirst5();
