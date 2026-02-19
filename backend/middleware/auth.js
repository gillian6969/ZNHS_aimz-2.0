import jwt from 'jsonwebtoken';
import { Student, Staff } from '../models/index.js';

export const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.role === 'student') {
        req.user = await Student.findByPk(decoded.id, { attributes: { exclude: ['passwordHash'] } });
      } else {
        req.user = await Staff.findByPk(decoded.id, { attributes: { exclude: ['passwordHash'] } });
      }
      if (!req.user) return res.status(401).json({ message: 'Not authorized, user not found' });
      next();
    } catch (error) {
      console.error(error);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }
  if (!token) return res.status(401).json({ message: 'Not authorized, no token' });
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Not authorized' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: `User role '${req.user.role}' is not authorized to access this route` });
    }
    next();
  };
};
