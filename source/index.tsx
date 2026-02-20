import React, {useState, useEffect} from 'react';
import {Text} from 'ink';

export const Counter = () => {
	const [counter, setCounter] = useState(0);

	useEffect(() => {
		const timer = setInterval(() => {
			setCounter((previousCounter: number) => previousCounter + 1);
		}, 10);
		return () => {
			clearInterval(timer);
		};
	}, []);

	return <Text color="green">{counter} tests passed</Text>;
};

// render(<Counter />);
