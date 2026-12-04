import shopCartReducer from './shopCartReducer';
import { combineReducers } from 'redux';

const rootReducer = combineReducers({
    shopcart: shopCartReducer,
});

export default rootReducer;
