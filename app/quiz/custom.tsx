import React from 'react';
import { QuizPlayer } from '../../components/QuizPlayer';

export default function CustomQuizRoute() {
  return <QuizPlayer countdown={false} emptyText="No questions were found for this quiz." />;
}
