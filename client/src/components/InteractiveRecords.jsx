import React, { useState } from 'react';

export function InteractiveRecords({ buttonLabel }) {
  const [changed, setChanged] = useState(false);

  return (
    <div>
      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Dept.</th>
            <th>Phone</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Asha</td>
            <td>CS</td>
            <td className={changed ? 'changed' : ''}>{changed ? '8842' : '1234'}</td>
          </tr>
          <tr>
            <td>Riya</td>
            <td>CS</td>
            <td>1234</td>
          </tr>
          <tr>
            <td>Neha</td>
            <td>CS</td>
            <td>1234</td>
          </tr>
        </tbody>
      </table>

      <button type="button" className="btn" onClick={() => setChanged((c) => !c)}>
        {changed ? 'Reset records' : buttonLabel || 'Change phone number'}
      </button>

      <p>
        {changed
          ? 'The department now has conflicting numbers across student rows — an update anomaly.'
          : 'All students currently share the same duplicated department number.'}
      </p>
    </div>
  );
}
