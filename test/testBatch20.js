const axios = require('axios');

const email = '23f2005132@ds.study.iitm.ac.in';
const secret = 'Qwerty123';
const endpoint = 'http://localhost:7860/quiz';

const urls = [
    'https://p2testingone.vercel.app/q1.html',
    'https://p2testingone.vercel.app/q2.html',
    'https://p2testingone.vercel.app/q3.html',
    'https://p2testingone.vercel.app/q4.html',
    'https://p2testingone.vercel.app/q5.html',
    'https://p2testingone.vercel.app/q6.html',
    'https://p2testingone.vercel.app/q7.html',
    'https://p2testingone.vercel.app/q8.html',
    'https://p2testingone.vercel.app/q9.html',
    'https://p2testingone.vercel.app/q10.html',
    'https://p2testingone.vercel.app/q11.html',
    'https://p2testingone.vercel.app/q12.html',
    'https://p2testingone.vercel.app/q13.html',
    'https://p2testingone.vercel.app/q14.html',
    'https://p2testingone.vercel.app/q15.html',
    'https://p2testingone.vercel.app/q16.html',
    'https://p2testingone.vercel.app/q17.html',
    'https://p2testingone.vercel.app/q18.html',
    'https://p2testingone.vercel.app/q19.html',
    'https://p2testingone.vercel.app/q20.html'
];

async function testAll() {
    console.log('Testing all 20 p2testingone URLs...\n');
    console.log('Using 5 second delay between requests to avoid rate limits.\n');

    for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        console.log(`[${i + 1}/20] Triggering: ${url}`);

        try {
            const response = await axios.post(endpoint, { email, secret, url });
            console.log(`✓ Accepted: ${response.data.message}`);

            // Wait 5 seconds between requests to avoid rate limits
            if (i < urls.length - 1) {
                console.log('Waiting 5 seconds...\n');
                await new Promise(r => setTimeout(r, 5000));
            }
        } catch (error) {
            console.log(`✗ Failed: ${error.message}\n`);
        }
    }

    console.log('\n=== All 20 requests sent ===');
    console.log('Check server logs for detailed results.');
}

testAll();
