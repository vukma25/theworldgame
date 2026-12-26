import { createClient } from 'redis';
import { required } from '../config/env.js';

class Redis {
    constructor() {
        this.client = null
    }

    setRedisClient(client) {
        this.client = client
    }

    getRedisClient() {
        if (!this.client) {
            throw new Error('Redis client has not been initialized');
        }
        if (!this.client.isReady) {
            throw new Error('Redis client is not ready');
        }
        return this.client
    }

    async connect() {
        this.client = createClient({
            url: required('REDIS_URL'),
            socket: {
                reconnectStrategy: (retries) => {
                    return Math.min(retries * 100, 3000);
                }
            }
        })

        this.client.on('error', (err) => { console.error('[redis]', err.message) })
        await this.client.connect()
    }

    async disconnect() {
        if (this.client) {
            await this.client.quit();
            this.client = null;
        }
    }

}


const redis = new Redis()
export default redis
