import React, {useState} from 'react';
import {Box, Text} from 'ink';
import TextInput from 'ink-text-input';

const questions = [
	'What have you built before, even if small?',
	'What languages do you feel comfortable in?',
	'Have you ever read someone else\'s codebase? What was that like?',
	'What\'s the most complex thing you\'ve worked on?',
	'What kind of projects are you interested in contributing to?',
];

type Props = {
	onComplete: (answers: string[]) => void;
};

export default function QuestionnaireScreen({onComplete}: Props) {
	const [answers, setAnswers] = useState<string[]>([]);
	const [currentInput, setCurrentInput] = useState('');

	const currentIndex = answers.length;
	const isLastQuestion = currentIndex === questions.length - 1;

	const handleSubmit = (value: string) => {
		const trimmed = value.trim();
		if (trimmed.length === 0) {
			return;
		}

		const nextAnswers = [...answers, trimmed];

		if (isLastQuestion) {
			onComplete(nextAnswers);
		} else {
			setAnswers(nextAnswers);
			setCurrentInput('');
		}
	};

	return (
		<Box flexDirection="column" gap={1} padding={1}>
			<Box justifyContent="space-between">
				<Text bold color="cyan">
					Quick Questionnaire
				</Text>
				<Text dimColor>
					{currentIndex + 1}/{questions.length}
				</Text>
			</Box>

			{/* Previous Q&A pairs, dimmed */}
			{answers.map((answer, index) => (
				// Index is stable here — answered questions never reorder
				// eslint-disable-next-line react/no-array-index-key
				<Box key={index} flexDirection="column">
					<Text dimColor>Q: {questions[index]}</Text>
					<Text dimColor>A: {answer}</Text>
				</Box>
			))}

			{/* Current question */}
			<Box flexDirection="column">
				<Text bold>{questions[currentIndex]}</Text>
				<Box>
					<Text bold color="green">{'> '}</Text>
					<TextInput
						value={currentInput}
						onChange={setCurrentInput}
						onSubmit={handleSubmit}
					/>
				</Box>
			</Box>

			{isLastQuestion && (
				<Text dimColor italic>
					Last question — press Enter to finish.
				</Text>
			)}
		</Box>
	);
}
