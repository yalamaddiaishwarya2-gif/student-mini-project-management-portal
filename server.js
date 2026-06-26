import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDatabase, getActiveDbType } from './config/db.js';
import { initSqlModels, ProjectRepository, TaskRepository } from './repositories/repository.js';
import { getProjects, getProjectById, createProject, updateProject, deleteProject } from './controllers/projectController.js';
import { getTasks, getTaskById, createTask, updateTask, deleteTask } from './controllers/taskController.js';
import errorHandler from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Logger middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Database Initialization & Startup
const startServer = async () => {
  const { dbType } = await connectDatabase();
  
  if (dbType === 'postgres' || dbType === 'mysql') {
    initSqlModels();
    // Sync SQL models
    try {
      // In development, alter tables to match models without losing data where possible
      await import('./config/db.js').then(async ({ sequelizeInstance }) => {
        if (sequelizeInstance) {
          await sequelizeInstance.sync({ alter: true });
          console.log('SQL Models synchronized successfully.');
        }
      });
    } catch (err) {
      console.error('SQL Synchronization failed:', err.message);
    }
  }

  // API Routes
  
  // Projects
  app.get('/api/projects', getProjects);
  app.get('/api/projects/:id', getProjectById);
  app.post('/api/projects', createProject);
  app.put('/api/projects/:id', updateProject);
  app.delete('/api/projects/:id', deleteProject);

  // Tasks
  app.get('/api/tasks', getTasks);
  app.get('/api/tasks/:id', getTaskById);
  app.post('/api/tasks', createTask);
  app.put('/api/tasks/:id', updateTask);
  app.delete('/api/tasks/:id', deleteTask);

  // Dashboard Stats
  app.get('/api/stats', async (req, res, next) => {
    try {
      const projects = await ProjectRepository.getAll();
      const tasks = await TaskRepository.getAll();

      const totalProjects = projects.length;
      const totalTasks = tasks.length;
      const pendingTasks = tasks.filter(t => t.status === 'pending').length;
      const inProgressTasks = tasks.filter(t => t.status === 'in-progress').length;
      const completedTasks = tasks.filter(t => t.status === 'completed').length;

      res.json({
        success: true,
        data: {
          databaseType: getActiveDbType(),
          totalProjects,
          totalTasks,
          pendingTasks,
          inProgressTasks,
          completedTasks
        }
      });
    } catch (error) {
      next(error);
    }
  });

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      status: 'OK',
      database: getActiveDbType(),
      timestamp: new Date()
    });
  });

  // Centralized Error Handling Middleware
  app.use(errorHandler);

  app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT} [Database: ${dbType}]`);
  });
};

startServer().catch(err => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
