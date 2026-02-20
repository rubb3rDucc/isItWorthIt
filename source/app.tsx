import React from 'react';
import {Text, Box} from 'ink';
import {Counter} from './index.js';
type Props = {
	name: string | undefined;
};



export default function App({name = 'Stranger'}: Props) {
	return (
		<>
			<Box borderStyle='single' borderColor='greenBright' gap={1} flexWrap='wrap' padding={2} margin={2}>
				<Text>Something something</Text>
				<Text>Something something</Text>
				<Text>Something something</Text>
			</Box>
			<Counter/>
			<Text>
				Hello, <Text color="green">{name}</Text>
			</Text>
		</>
	);
}
