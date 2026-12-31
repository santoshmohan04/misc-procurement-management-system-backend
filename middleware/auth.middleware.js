import jwt from "jsonwebtoken";
import { getUser } from "../repository/index.js";

export const authenticate = async (req, res, next) => {
  try {
    const token = req.header("Authorization").replace("Bearer ", "");
    const { _id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await getUser({ _id });
    if (!user) {
      res.status(401).send("Unauthorized");
    } else {
      req.user = user;
      next();
    }
  } catch (err) {
    res.status(401).send("Unauthorized");
  }
};

export const optionalAuthenticate = async (req, res, next) => {
  if (!req.header("Authorization")) return next();
  return authenticate(req, res, next);
};

export const authorizeRoles =
  (...roles) =>
  (req, res, next) => {
    if (
      !req.user ||
      !roles.includes(
        req.user.role === "PROCUREMENTSTAFF" ? "PROCUREMENT" : req.user.role,
      )
    ) {
      return res.status(403).send("Forbidden");
    }
    return next();
  };
