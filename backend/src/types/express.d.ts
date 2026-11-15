declare global {
  namespace Express {
    interface Request {
      adminUser?: {
        id: string
        role: 'admin'
      }
    }
  }
}

export {}
