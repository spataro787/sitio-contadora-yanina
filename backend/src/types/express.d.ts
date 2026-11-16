declare global {
  namespace Express {
    interface Request {
      adminUser?: {
        id: string
        role: 'admin'
        expiresAt: number
      }
    }
  }
}

export {}
