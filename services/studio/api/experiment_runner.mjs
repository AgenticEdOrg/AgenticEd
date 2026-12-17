import { experimentContracts } from '@agenticed/experiment-registry';

const supportedExperiments = new Map([
    ['scores-to-probabilities', '1.0.0']
]);

const MAX_INPUT_BYTES = 16384;

async function main() {
    let raw = '';
    let size = 0;

    for await (const chunk of process.stdin) {
        size += Buffer.byteLength(chunk);

        if (size > MAX_INPUT_BYTES) {
            throw new Error('Input exceeds size limit');
        }

        raw += chunk.toString();
    }

    const request = JSON.parse(raw);

    if (!request || typeof request !== 'object' ||
        Array.isArray(request)) {
        throw new Error('Invalid request');
    }

    const allowedFields = [
        'experiment_id',
        'schema_version',
        'parameters'
    ];

    if (Object.keys(request).some(
        key => !allowedFields.includes(key)
    )) {
        throw new Error('Unexpected request field');
    }

    const version = supportedExperiments.get(
        request.experiment_id
    );

    if (!version) {
        throw new Error('Unsupported experiment');
    }

    if (request.schema_version !== version) {
        throw new Error('Unsupported schema version');
    }

    const contract = experimentContracts[
        request.experiment_id
    ];

    const parameters = contract.input.parse(
        request.parameters
    );

    const result = contract.result.parse(
        contract.run(parameters)
    );

    process.stdout.write(JSON.stringify({
        experiment_id: request.experiment_id,
        schema_version: version,
        parameters,
        result,
        evidence_type: 'illustrative',
        execution_type: 'server'
    }));
}

main().catch(() => {
    process.stderr.write('Experiment execution rejected\n');
    process.exitCode = 1;
});
