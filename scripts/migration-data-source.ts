import { getAppWriteDataSource } from "../src/data-source";

// TypeORM's CLI expects exactly one exported DataSource instance.
export default getAppWriteDataSource();
