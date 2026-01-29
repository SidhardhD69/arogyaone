import { NextRequest, NextResponse } from 'next/server';

import { bases, forwardJson, requireAdmin } from '../../utils';

export async function GET(req: NextRequest, { params }: { params: { taskId: string } }): Promise<NextResponse> {
  requireAdmin(req);
  const data = await forwardJson(`${bases.delivery}/delivery/tasks/${params.taskId}`);
  return NextResponse.json(data);
}
