import app from "../server.js";

export default function handler(req: any, res: any) {
  try {
    return app(req, res);
  } catch (err: any) {
    console.error("Vercel API handler error:", err);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: err?.message || "Serverless API execution failed"
      });
    }
  }
}
