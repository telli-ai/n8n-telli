
import { Telli } from '../../nodes/Telli/Telli.node';

describe('Telli V2 pagination', () => {
    const createContext = (
        operation: string,
        responses: Array<Record<string, unknown>>,
    ) => {
        const httpRequestWithAuthentication = jest.fn(
            async (_credentials: string, _options: Record<string, unknown>) => responses.shift(),
        );

        const context = {
            getInputData: () => [{ json: {} }],
            getNodeParameter: (name: string, _index: number, fallback?: unknown) => {
                if (name === 'operation') return operation;
                if (name === 'returnAll') return true;
                return fallback;
            },
            helpers: {
                httpRequestWithAuthentication,
            },
            continueOnFail: () => false,
            getNode: () => ({}),
        };

        return { context, httpRequestWithAuthentication };
    };

    const operations = [
        {
            operation: 'list-contacts-v2',
            endpoint: 'https://api.telli.com/v2/contacts',
            first: { id: 'contact-1' },
            second: { id: 'contact-2' },
        },
        {
            operation: 'list-agents-v2',
            endpoint: 'https://api.telli.com/v2/agents',
            first: { id: 'agent-1' },
            second: { id: 'agent-2' },
        },
    ];

    it.each(operations)(
        'retrieves all pages for $operation',
        async ({ operation, endpoint, first, second }) => {
            const { context, httpRequestWithAuthentication } = createContext(
                operation,
                [
                    {
                        data: [first],
                        pageInfo: {
                            hasNextPage: true,
                            nextCursor: 'cursor-page-2',
                        },
                    },
                    {
                        data: [second],
                        pageInfo: {
                            hasNextPage: false,
                            nextCursor: null,
                        },
                    },
                ],
            );

            const node = new Telli();
            const result = await (node.execute as any).call(context);

            expect(result[0][0].json.data).toEqual([first, second]);
            expect(httpRequestWithAuthentication).toHaveBeenCalledTimes(2);

            expect(httpRequestWithAuthentication.mock.calls[0][1]).toMatchObject({
                method: 'GET',
                url: endpoint,
                qs: { limit: 100 },
            });

            expect(httpRequestWithAuthentication.mock.calls[1][1]).toMatchObject({
                method: 'GET',
                url: endpoint,
                qs: {
                    limit: 100,
                    cursor: 'cursor-page-2',
                },
            });
        },
    );

    it.each(operations)(
        'stops after the first page when hasNextPage is false for $operation',
        async ({ operation, first }) => {
            const { context, httpRequestWithAuthentication } = createContext(
                operation,
                [
                    {
                        data: [first],
                        pageInfo: {
                            hasNextPage: false,
                            nextCursor: null,
                        },
                    },
                ],
            );

            const node = new Telli();
            const result = await (node.execute as any).call(context);

            expect(result[0][0].json.data).toEqual([first]);
            expect(httpRequestWithAuthentication).toHaveBeenCalledTimes(1);
        },
    );

    it.each(operations)(
        'handles an empty first page for $operation',
        async ({ operation }) => {
            const { context, httpRequestWithAuthentication } = createContext(
                operation,
                [
                    {
                        data: [],
                        pageInfo: {
                            hasNextPage: false,
                            nextCursor: null,
                        },
                    },
                ],
            );

            const node = new Telli();
            const result = await (node.execute as any).call(context);

            expect(result[0][0].json.data).toEqual([]);
            expect(httpRequestWithAuthentication).toHaveBeenCalledTimes(1);
        },
    );
    it.each(operations)(
        'stops pagination when the cursor is empty for $operation',
        async ({ operation, first }) => {
            const { context, httpRequestWithAuthentication } = createContext(
                operation,
                [
                    {
                        data: [first],
                        pageInfo: {
                            hasNextPage: true,
                            nextCursor: '',
                        },
                    },
                ],
            );

            const node = new Telli();
            const result = await (node.execute as any).call(context);

            expect(result[0][0].json.data).toEqual([first]);
            expect(httpRequestWithAuthentication).toHaveBeenCalledTimes(1);
        },
    );
});
