const axios = require('axios');

const email = '23f2005132@ds.study.iitm.ac.in';
const secret = 'Qwerty123';
const endpoint = 'http://localhost:7860/quiz';

const urls = [
    'https://tdsbasictest.vercel.app/quiz/1',
    'https://tdsbasictest.vercel.app/quiz/2',
    'https://tdsbasictest.vercel.app/quiz/3',
    'https://tdsbasictest.vercel.app/quiz/4',
    'https://tdsbasictest.vercel.app/quiz/5',
    'https://tdsbasictest.vercel.app/quiz/6',
    'https://tdsbasictest.vercel.app/quiz/7',
    'https://tdsbasictest.vercel.app/quiz/8',
    'https://tdsbasictest.vercel.app/quiz/9',
    'https://tdsbasictest.vercel.app/quiz/10'
];

async function testAll() {
    console.log('Testing all 10 tdsbasictest URLs...\n');

    for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        console.log(`[${i + 1}/10] Triggering: ${url}`);

        try {
            const response = await axios.post(endpoint, { email, secret, url });
            console.log(`✓ Accepted: ${response.data.message}`);

            // Wait a bit between requests to avoid overwhelming the server
            await new Promise(r => setTimeout(r, 3000));
        } catch (error) {
            console.log(`✗ Failed: ${error.message}`);
        }
        console.log('');
    }

    console.log('All requests sent. Check server logs for results.');
}

testAll();
