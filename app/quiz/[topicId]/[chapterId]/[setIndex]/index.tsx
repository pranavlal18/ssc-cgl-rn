import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { QuizPlayer } from '../../../../../components/QuizPlayer';
import { param } from '../../../../../lib/utils';

export default function PracticeQuizRoute() {
  const params = useLocalSearchParams<{
    topicId?: string;
    chapterId?: string;
    setIndex?: string;
  }>();
  const topicId = param(params.topicId);
  const chapterId = param(params.chapterId);
  const setIndex = param(params.setIndex);

  return (
    <QuizPlayer
      countdown={false}
      emptyText="This practice set could not be found."
      finishParams={{ topicId, chapterId, setIndex }}
    />
  );
}
