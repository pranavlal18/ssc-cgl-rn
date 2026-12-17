import React from 'react';
import { QuizPlayer } from '../../../components/QuizPlayer';

export default function DailyQuizPlayRoute() {
  return (
    <QuizPlayer
      countdown
      emptyText="No daily quiz is in progress. Open the Daily Quiz card to start today's set."
    />
  );
}
