import { algoliasearch } from 'algoliasearch';
import User from '../models/user.js';
import Game from '../models/game.js';

const client = algoliasearch(process.env.APP_ID, process.env.WRITE_API_KEY);

const processRecords = async () => {
    const [users, games] = await Promise.all([
        User.find().select("_id username avatar bio").lean(),
        Game.find().select("_id name source route category").lean()
    ]);

    const userDataset = users.map(({ _id, username, avatar, bio }) => ({
        objectID: _id.toString(),
        userId: _id.toString(),
        username,
        avatar,
        bio
    }));

    const gameDataset = games.map(({ _id, name, source, route, category }) => ({
        objectID: _id.toString(),
        gameId: _id.toString(),
        name,
        source,
        route,
        category
    }));
    console.log({ userDataset, gameDataset })

    await Promise.all([
        client.saveObjects({ indexName: 'theworldgame-users', objects: userDataset }),
        client.saveObjects({ indexName: 'theworldgame-games', objects: gameDataset })
    ]);

    return { userDataset, gameDataset };
};

export async function sendDatasetSearch() {
    const datasets = await processRecords();
    console.log('Successfully indexed objects!');
    return datasets;
}