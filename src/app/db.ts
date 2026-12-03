import { DBConfig } from 'ngx-indexed-db';

export const dbConfig: DBConfig = {
    name: 'github-releases',
    version: 1,
    objectStoresMeta: [
        {
            store: 'token-store',
            storeConfig: {
                keyPath: 'id',
                autoIncrement: false
            },
            storeSchema: [
                {
                    name: 'token',
                    keypath: 'token',
                    options: {
                        unique: false
                    }
                }
            ]
        }
    ]
};
