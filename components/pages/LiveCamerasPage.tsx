'use client';

import React from 'react';
import CameraStream, { type CameraStreamProps } from '../CameraStream';

export default function LiveCamerasPage(props: CameraStreamProps) {
  return <CameraStream {...props} />;
}
