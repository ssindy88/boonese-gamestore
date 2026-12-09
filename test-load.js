import http from 'k6/http';
import { sleep, check } from 'k6';

export const options = {
    stages: [
        { duration: '15s', target: 50 }, // ramp up to 50 users
        { duration: '30s', target: 50 }, // steady load for 30 seconds
        { duration: '15s', target: 0 }, // ramp down to 0 users
    ],

    thresholds: {
        http_req_duration: ['p(95)<250'], // 95% of requests must finish under 250ms
        http_req_failed: ['rate<0.02'], // Request failure rate must stay below 2%
    },
};

export default function () {
    const res = http.get('http://localhost:3030/games')

    check(res, {
        'status 200': (r) => r.status === 200,
    })

    sleep(0.5)
}