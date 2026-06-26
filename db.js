import mongoose from 'mongoose';
import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

let activeDbType = 'in-memory';
let sequelizeInstance = null;
let mongooseInstance = null;

export async function connectDatabase() {
  const { MONGODB_URI, DATABASE_URL, DB_DIALECT, DB_HOST, DB_NAME, DB_USER, DB_PASSWORD, DB_PORT } = process.env;

  // 1. Attempt MongoDB if MONGODB_URI is provided
  if (MONGODB_URI) {
    try {
      console.log('Attempting to connect to MongoDB...');
      mongooseInstance = await mongoose.connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 3000,
      });
      activeDbType = 'mongodb';
      console.log('Successfully connected to MongoDB.');
      return { dbType: activeDbType, connection: mongooseInstance };
    } catch (error) {
      console.error('Failed to connect to MongoDB:', error.message);
      console.log('Falling back to other options...');
    }
  }

  // 2. Attempt SQL Database if Sequelize config is provided
  const hasSequelizeConfig = DATABASE_URL || (DB_HOST && DB_NAME && DB_USER);
  if (hasSequelizeConfig) {
    try {
      if (DATABASE_URL) {
        console.log('Attempting to connect to SQL database via DATABASE_URL...');
        // Automatically determine dialect from URL or default to postgres
        const dialect = DATABASE_URL.startsWith('postgres') ? 'postgres' : 'mysql';
        sequelizeInstance = new Sequelize(DATABASE_URL, {
          dialect,
          logging: false,
          dialectOptions: dialect === 'postgres' ? {
            ssl: {
              require: true,
              rejectUnauthorized: false
            }
          } : {}
        });
      } else {
        console.log(`Attempting to connect to SQL database (${DB_DIALECT || 'mysql'}) via individual credentials...`);
        sequelizeInstance = new Sequelize(DB_NAME, DB_USER, DB_PASSWORD, {
          host: DB_HOST,
          port: DB_PORT || (DB_DIALECT === 'postgres' ? 5432 : 3306),
          dialect: DB_DIALECT || 'mysql',
          logging: false,
        });
      }

      await sequelizeInstance.authenticate();
      activeDbType = DB_DIALECT || (DATABASE_URL && DATABASE_URL.startsWith('postgres') ? 'postgres' : 'mysql');
      console.log(`Successfully connected to SQL database (${activeDbType}).`);
      return { dbType: activeDbType, connection: sequelizeInstance };
    } catch (error) {
      console.error('Failed to connect to SQL database:', error.message);
      console.log('Falling back to other options...');
    }
  }

  // 3. Fallback to In-Memory
  console.warn('\n========================================================================');
  console.warn('⚠️  WARNING: No database credentials provided or connection failed.');
  console.warn('⚠️  AUTOMATIC FALLBACK: Running with In-Memory Database.');
  console.warn('⚠️  Note: Data will be lost when the server restarts.');
  console.warn('========================================================================\n');
  
  activeDbType = 'in-memory';
  return { dbType: activeDbType, connection: null };
}

export function getActiveDbType() {
  return activeDbType;
}

export { sequelizeInstance, mongooseInstance };
