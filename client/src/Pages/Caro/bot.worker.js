/* eslint-env worker */
import { chooseMove } from './bot'

onmessage = ({ data: { id, ...question } }) => {
    postMessage({ id, cell: chooseMove(question) })
}
