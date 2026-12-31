import express from "express";
import { celebrate } from "celebrate";
import { SignupBodySchema, LoginBodySchema } from "../schema/user.schema.js";
import {
  saveUser,
  loginUser,
  viewProfile,
  getUsersController,
  updateUserController,
  deleteUserController,
  refreshTokenController,
  logoutController,
} from "../controllers/index.js";
import {
  authenticate,
  authorizeRoles,
  optionalAuthenticate,
} from "../middleware/auth.middleware.js";

const userRouter = express.Router();

userRouter.post(
  "/",
  optionalAuthenticate,
  celebrate({ body: SignupBodySchema }),
  saveUser,
);
userRouter.post("/login", celebrate({ body: LoginBodySchema }), loginUser);
userRouter.post("/refresh", refreshTokenController);
userRouter.post("/logout", authenticate, logoutController);
userRouter.get("/me", authenticate, viewProfile);
userRouter.get("/", authenticate, authorizeRoles("ADMIN"), getUsersController);
userRouter.put("/:id", authenticate, updateUserController);
userRouter.delete(
  "/:id",
  authenticate,
  authorizeRoles("ADMIN"),
  deleteUserController,
);

export default userRouter;
