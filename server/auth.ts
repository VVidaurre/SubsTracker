import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as DbUser } from "@shared/schema";
import { pool } from "./db";

const scryptAsync = promisify(scrypt);

const pgSession = connectPg(session);

declare global {
  namespace Express {
    interface User extends DbUser {}
  }
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    store: new pgSession({
      pool,
      createTableIfMissing: true,
    }),
    secret: process.env.SESSION_SECRET || "gbm_super_secret_session_key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      httpOnly: true, // Security requirement
      // secure: app.get("env") === "production", // Enable in prod
    },
  };

  // In production (Replit default), we might be behind a proxy
  if (app.get("env") === "production") {
    app.set("trust proxy", 1);
  }

  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user) {
          return done(null, false, { message: "Incorrect username." });
        }

        const [salt, key] = user.password.split(":");
        const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;

        if (timingSafeEqual(Buffer.from(key, "hex"), derivedKey)) {
          return done(null, user);
        } else {
          return done(null, false, { message: "Incorrect password." });
        }
      } catch (err) {
        return done(err);
      }
    }),
  );

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  // Crypto helpers for password hashing
  return {
    hashPassword: async (password: string) => {
      const salt = randomBytes(16).toString("hex");
      const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
      return `${salt}:${derivedKey.toString("hex")}`;
    }
  };
}
