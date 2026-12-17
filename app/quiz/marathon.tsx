import React from 'react';
import { QuizPlayer } from '../../components/QuizPlayer';

export default function MarathonQuizRoute() {
  return (
    <QuizPlayer
      countdown
      emptyText="No marathon is in progress. Start a 5-minute marathon from the Marathon tab."
    />
  );
}
