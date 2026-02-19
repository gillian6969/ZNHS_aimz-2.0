import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

const sequelize = new Sequelize(
  process.env.DB_NAME || 'znhs_aims',
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD || '',
  {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    dialect: 'mysql',
    logging: false,
    define: { underscored: true, timestamps: true },
  }
);

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('MySQL Connected:', process.env.DB_HOST || 'localhost');
    console.log('Database:', process.env.DB_NAME || 'znhs_aims');
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
};

export default connectDB;
export { sequelize };
